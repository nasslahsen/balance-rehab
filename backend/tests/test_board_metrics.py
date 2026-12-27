import math
from types import SimpleNamespace

import pytest

from app.services.board_metrics import compute_board_metrics, prediction_ellipse_factor


def samples(points, step_ms=200):
    return [
        SimpleNamespace(
            timestamp_ms=index * step_ms,
            anterior_posterior_sway=ap,
            medial_lateral_sway=ml,
            stability_score=None,
            front_left=None,
            front_right=None,
            rear_left=None,
            rear_right=None,
        )
        for index, (ap, ml) in enumerate(points)
    ]


def test_prediction_factor_matches_the_f_distribution_and_its_chi_square_limit():
    # n = 4: F(0.95; 2, 2) = 19, so k = 2·3·5 / (4·2) · 19.
    assert prediction_ellipse_factor(4) == pytest.approx(71.25)
    # n = 30: F(0.95; 2, 28) = 3.3404 (statistical tables).
    assert prediction_ellipse_factor(30) == pytest.approx(2 * 29 * 31 / (30 * 28) * 3.3404, rel=1e-4)
    # Large n: χ²(0.95; 2) = 5.9915.
    assert prediction_ellipse_factor(100_000) == pytest.approx(5.9915, abs=1e-3)


def test_ellipse_area_matches_the_closed_form():
    # Sample covariance of these points is (2/3)·I, so the area is π · 71.25 · 2/3.
    metrics = compute_board_metrics(samples([(1, 0), (-1, 0), (0, 1), (0, -1)]))
    assert metrics["ellipse_area_95"] == pytest.approx(math.pi * 71.25 * 2 / 3, abs=0.01)


def test_ellipse_area_accounts_for_ap_ml_correlation():
    # Points on a line have no area, however far they spread.
    metrics = compute_board_metrics(samples([(value, value) for value in (-2, -1, 0, 1, 2)]))
    assert metrics["ellipse_area_95"] == 0.0


def test_ellipse_area_needs_three_samples():
    assert compute_board_metrics(samples([(1, 0), (0, 1)]))["ellipse_area_95"] is None


def test_mean_velocity_is_path_length_over_duration():
    metrics = compute_board_metrics(samples([(0, 0), (3, 4), (3, 0)], step_ms=500))
    assert metrics["path_length"] == 9.0
    assert metrics["sway_velocity"] == 9.0


def test_invalid_samples_lower_sensor_quality_only():
    rows = samples([(0, 0), (1, 0), (None, None), (0, 1)])
    metrics = compute_board_metrics(rows)
    assert metrics["sensor_quality"] == 75.0
    assert metrics["path_length"] == pytest.approx(1 + math.sqrt(2), abs=0.01)


def test_sway_is_measured_from_the_trials_mean_position():
    # The live baseline is zeroed from a single packet; an offset must not change any indicator.
    trial = [(0.5, 0.0), (-0.5, 0.4), (0.2, -0.4), (-0.2, 0.0)]
    centered = compute_board_metrics(samples(trial))
    offset = compute_board_metrics(samples([(ap + 3, ml - 2) for ap, ml in trial]))
    assert offset == centered
    assert centered["mean_resultant_sway"] < 0.5
    assert centered["board_stability_score"] > 95
