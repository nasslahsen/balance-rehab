"""Sway indicators computed from balance-board samples.

AP/ML values are baseline-relative ultrasonic distance changes in centimetres, i.e. a
proxy for board tilt, not a force-plate centre of pressure. See docs/methods.md.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from statistics import mean

SWAY_PENALTY_PER_CM = 10.0
ELLIPSE_COVERAGE = 0.95
UNSTABLE_BELOW = 65.0
RECOVERED_ABOVE = 70.0

BOARD_METRIC_FIELDS = (
    "board_stability_score",
    "mean_sway_ap",
    "mean_sway_ml",
    "max_sway_ap",
    "max_sway_ml",
    "mean_resultant_sway",
    "max_resultant_sway",
    "rms_sway",
    "path_length",
    "sensor_quality",
    "sway_velocity",
    "ellipse_area_95",
    "instability_events",
)


@dataclass(frozen=True)
class NormalizedBoardSample:
    timestamp_ms: int
    anterior_posterior_sway: float
    medial_lateral_sway: float
    stability_score: float


def stability_from_sway(ap: float, ml: float) -> float:
    return max(0.0, min(100.0, 100.0 - math.hypot(ap, ml) * SWAY_PENALTY_PER_CM))


def sway_from_corners(sample) -> dict[str, float] | None:
    corners = [sample.front_left, sample.front_right, sample.rear_left, sample.rear_right]
    if any(value is None for value in corners):
        return None
    return {
        "ap": (sample.rear_left + sample.rear_right) / 2 - (sample.front_left + sample.front_right) / 2,
        "ml": (sample.front_left + sample.rear_left) / 2 - (sample.front_right + sample.rear_right) / 2,
    }


def normalize_board_samples(samples: list) -> list[NormalizedBoardSample]:
    normalized: list[NormalizedBoardSample] = []
    for sample in sorted(samples, key=lambda item: item.timestamp_ms):
        ap = sample.anterior_posterior_sway
        ml = sample.medial_lateral_sway
        if ap is None or ml is None:
            computed = sway_from_corners(sample)
            if computed is None:
                continue
            ap, ml = computed["ap"], computed["ml"]

        stability = sample.stability_score
        if stability is None:
            stability = stability_from_sway(ap, ml)

        normalized.append(
            NormalizedBoardSample(
                timestamp_ms=sample.timestamp_ms,
                anterior_posterior_sway=round(ap, 3),
                medial_lateral_sway=round(ml, 3),
                stability_score=round(stability, 1),
            )
        )
    return normalized


def center_on_mean_position(samples: list[NormalizedBoardSample]) -> list[NormalizedBoardSample]:
    """Sway relative to the trial's mean position (Prieto et al., 1996).

    The live baseline is zeroed from a single packet when a recording starts, so the board's tilt at
    that instant would otherwise add a constant offset to every distance and to the score.
    """
    mean_ap = mean(sample.anterior_posterior_sway for sample in samples)
    mean_ml = mean(sample.medial_lateral_sway for sample in samples)
    centered = []
    for sample in samples:
        ap = sample.anterior_posterior_sway - mean_ap
        ml = sample.medial_lateral_sway - mean_ml
        centered.append(NormalizedBoardSample(sample.timestamp_ms, ap, ml, stability_from_sway(ap, ml)))
    return centered


def compute_board_metrics(samples: list) -> dict:
    valid = normalize_board_samples(samples)
    if not valid:
        return {field: None for field in BOARD_METRIC_FIELDS}
    normalized = center_on_mean_position(valid)

    ap_values = [abs(sample.anterior_posterior_sway) for sample in normalized]
    ml_values = [abs(sample.medial_lateral_sway) for sample in normalized]
    resultant_values = [math.hypot(sample.anterior_posterior_sway, sample.medial_lateral_sway) for sample in normalized]
    path_length = compute_path_length(normalized)

    return {
        "board_stability_score": round(mean(sample.stability_score for sample in normalized), 1),
        "mean_sway_ap": round(mean(ap_values), 2),
        "mean_sway_ml": round(mean(ml_values), 2),
        "max_sway_ap": round(max(ap_values), 2),
        "max_sway_ml": round(max(ml_values), 2),
        "mean_resultant_sway": round(mean(resultant_values), 2),
        "max_resultant_sway": round(max(resultant_values), 2),
        "rms_sway": round(math.sqrt(mean(value * value for value in resultant_values)), 2),
        "path_length": round(path_length, 2),
        "sensor_quality": round(100 * len(normalized) / len(samples), 1),
        "sway_velocity": round(compute_sway_velocity(normalized, path_length), 2),
        "ellipse_area_95": _rounded(compute_ellipse_area_95(normalized), 2),
        "instability_events": count_instability_events(normalized),
    }


def compute_path_length(samples: list[NormalizedBoardSample]) -> float:
    return sum(
        math.hypot(
            current.anterior_posterior_sway - previous.anterior_posterior_sway,
            current.medial_lateral_sway - previous.medial_lateral_sway,
        )
        for previous, current in zip(samples, samples[1:])
    )


def compute_sway_velocity(samples: list[NormalizedBoardSample], path_length: float) -> float:
    if len(samples) < 2:
        return 0.0
    total_seconds = (samples[-1].timestamp_ms - samples[0].timestamp_ms) / 1000
    return path_length / total_seconds if total_seconds > 0 else 0.0


def prediction_ellipse_factor(n: int, coverage: float = ELLIPSE_COVERAGE) -> float:
    """k such that the prediction ellipse (x − x̄)ᵀ S⁻¹ (x − x̄) = k holds `coverage` of new points.

    k = 2(n − 1)(n + 1) / (n(n − 2)) · F(coverage; 2, n − 2), which tends to χ²(coverage; 2) as n grows.
    The F quantile with 2 numerator degrees of freedom has a closed form.
    """
    m = n - 2
    f_quantile = m / 2 * ((1 - coverage) ** (-2 / m) - 1)
    return 2 * (n - 1) * (n + 1) / (n * m) * f_quantile


def compute_ellipse_area_95(samples: list[NormalizedBoardSample]) -> float | None:
    """Area (cm²) of the 95 % prediction ellipse of the AP/ML points: π · k · √det(S) (Schubert & Kirchner 2014)."""
    if len(samples) < 3:
        return None
    ap = [sample.anterior_posterior_sway for sample in samples]
    ml = [sample.medial_lateral_sway for sample in samples]
    mean_ap, mean_ml = mean(ap), mean(ml)
    denominator = len(samples) - 1
    var_ap = sum((value - mean_ap) ** 2 for value in ap) / denominator
    var_ml = sum((value - mean_ml) ** 2 for value in ml) / denominator
    cov = sum((a - mean_ap) * (m - mean_ml) for a, m in zip(ap, ml)) / denominator
    return math.pi * prediction_ellipse_factor(len(samples)) * math.sqrt(max(0.0, var_ap * var_ml - cov * cov))


def _rounded(value: float | None, digits: int) -> float | None:
    return None if value is None else round(value, digits)


def count_instability_events(samples: list[NormalizedBoardSample]) -> int:
    """Excursions below UNSTABLE_BELOW; an event ends only once stability recovers above RECOVERED_ABOVE."""
    events = 0
    in_event = False
    for sample in samples:
        if not in_event and sample.stability_score < UNSTABLE_BELOW:
            events += 1
            in_event = True
        elif in_event and sample.stability_score > RECOVERED_ABOVE:
            in_event = False
    return events
