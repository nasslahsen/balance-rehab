"""Session status and composite score rules shared by every code path that stores a session."""

from __future__ import annotations

from collections.abc import Iterable, Sequence

FOLLOW_UP_BELOW = 65.0
TREND_DELTA = 5.0
TREND_WINDOW = 3
# Static, eyes open: the trial every visit records first and that scores are tracked on.
REFERENCE_PROTOCOL = ("static", "eyes_open")
BOARD_WEIGHT = 0.6
POSTURE_WEIGHT = 0.4


def classify_session(score: float | None, previous_scores: Sequence[float]) -> str | None:
    """Status of a session given the patient's earlier scores, oldest first.

    A change of at least TREND_DELTA points against the mean of the last TREND_WINDOW
    sessions marks a trend; otherwise the score alone decides between Follow-up and Stable.
    """
    if score is None:
        return None
    recent = [value for value in previous_scores if value is not None][-TREND_WINDOW:]
    if recent:
        baseline = sum(recent) / len(recent)
        if score <= baseline - TREND_DELTA:
            return "Declining"
        if score >= baseline + TREND_DELTA:
            return "Improving"
    return "Follow-up" if score < FOLLOW_UP_BELOW else "Stable"


def composite_score(board_score: float | None, posture_score: float | None) -> float | None:
    """Total balance score: weighted board and posture scores, or whichever one exists."""
    if board_score is not None and posture_score is not None:
        return round(board_score * BOARD_WEIGHT + posture_score * POSTURE_WEIGHT, 1)
    if board_score is not None:
        return round(board_score, 1)
    if posture_score is not None:
        return round(posture_score, 1)
    return None


def is_reference(session) -> bool:
    return (session.test_type, session.visual_condition) == REFERENCE_PROTOCOL


def is_simulated(session) -> bool:
    """Recorded in demo mode: generated signals, which never describe the patient."""
    return getattr(session, "acquisition_mode", None) == "demo"


def reference_sessions(sessions: Iterable) -> list:
    """Measured, scored sessions, oldest first, restricted to the reference protocol when the patient has any.

    Eyes-closed and dynamic trials score lower by design, so mixing them into a patient's headline
    score or trend would make a normal visit look like a decline. Simulated sessions are left out.
    """
    scored = sorted(
        (session for session in sessions if session.total_balance_score is not None and not is_simulated(session)),
        key=lambda session: session.created_at,
    )
    reference = [session for session in scored if is_reference(session)]
    return reference or scored


def headline_session(sessions: Iterable):
    """The session a patient's latest score and status come from."""
    candidates = reference_sessions(sessions)
    return candidates[-1] if candidates else None
