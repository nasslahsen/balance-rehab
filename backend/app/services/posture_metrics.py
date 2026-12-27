"""Posture indicators from webcam pose samples (MediaPipe landmarks, computed in the browser).

Units: trunk inclination in degrees; shoulder/hip asymmetry and body-centre deviation in
percent of the image height/width.
"""

from __future__ import annotations

from statistics import mean


def posture_score(trunk_inclination: float, shoulder_asymmetry: float, hip_asymmetry: float, body_center_deviation: float) -> float:
    """Per-frame score; mirrors `postureScore` in frontend/src/webcam/poseMetrics.js."""
    raw = 100 - trunk_inclination * 2.1 - shoulder_asymmetry * 1.4 - hip_asymmetry * 1.2 - body_center_deviation * 0.8
    return float(max(35, min(99, round(raw))))


def compute_posture_metrics(samples: list) -> dict:
    usable = [sample for sample in samples if sample.posture_score is not None or sample.body_center_x is not None]
    return {
        "posture_stability_score": _average(sample.posture_score for sample in samples),
        "trunk_deviation": _average(sample.trunk_inclination for sample in samples),
        "shoulder_asymmetry": _average(sample.shoulder_asymmetry for sample in samples),
        "hip_asymmetry": _average(sample.hip_asymmetry for sample in samples),
        "body_center_deviation": _average(sample.body_center_deviation for sample in samples),
        "sample_count": len(samples),
        "tracking_quality": round(len(usable) / len(samples), 3) if samples else 0.0,
    }


def _average(values) -> float | None:
    present = [value for value in values if value is not None]
    return round(mean(present), 1) if present else None
