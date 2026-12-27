from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from app.services.clinical_status import classify_session, composite_score, headline_session, reference_sessions


@pytest.mark.parametrize(
    ("score", "previous", "expected"),
    [
        (None, [70.0], None),
        (80.0, [], "Stable"),
        (60.0, [], "Follow-up"),
        (70.0, [80.0, 78.0, 76.0], "Declining"),
        (84.0, [70.0, 72.0, 74.0], "Improving"),
        (74.0, [72.0, 73.0], "Stable"),
        (58.0, [50.0, 51.0, 52.0], "Improving"),
    ],
)
def test_classify_session(score, previous, expected):
    assert classify_session(score, previous) == expected


def test_classify_session_uses_only_recent_window():
    assert classify_session(80.0, [40.0, 40.0, 79.0, 80.0, 81.0]) == "Stable"


def test_composite_score_weights_board_and_posture():
    assert composite_score(80.0, 60.0) == 72.0
    assert composite_score(None, 60.0) == 60.0
    assert composite_score(None, None) is None


def _trial(test_type, visual_condition, score, day):
    return SimpleNamespace(
        test_type=test_type, visual_condition=visual_condition, total_balance_score=score, created_at=datetime(2026, 9, day, tzinfo=timezone.utc)
    )


def test_headline_session_prefers_the_latest_static_eyes_open_trial():
    eyes_open = _trial("static", "eyes_open", 78.0, 10)
    later_trials = [_trial("static", "eyes_closed", 61.0, 11), _trial("dynamic", "eyes_open", 66.0, 12)]
    assert headline_session([*later_trials, eyes_open]) is eyes_open
    assert [session.total_balance_score for session in reference_sessions([*later_trials, eyes_open])] == [78.0]


def test_headline_session_falls_back_to_any_scored_trial():
    only_eyes_closed = [_trial("static", "eyes_closed", 61.0, 11), _trial("static", "eyes_closed", None, 12)]
    assert headline_session(only_eyes_closed) is only_eyes_closed[0]
    assert headline_session([]) is None
