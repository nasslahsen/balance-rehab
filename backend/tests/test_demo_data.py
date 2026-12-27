from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models import Patient, PostureSample, RehabGameSession, SensorSample
from app.models import Session as AssessmentSession
from app.services.board_metrics import compute_board_metrics
from app.services.demo_data import DIFFICULTIES, EXERCISE_QUALITY, HOLD_EXERCISES, PROFILES, REACTION_LIMIT_MS, seed_demo_data

NOW = datetime(2026, 9, 30, 18, 0, tzinfo=timezone.utc)


@pytest.fixture(scope="module")
def seeded():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    db = sessionmaker(bind=engine)()
    result = seed_demo_data(db, now=NOW)
    yield db, result
    db.close()


def test_seed_creates_the_demo_clinic(seeded):
    db, result = seeded
    assert result["status"] == "seeded"
    assert 8 <= result["patients"] == len(PROFILES) <= 12
    assert 150 <= result["sessions"] <= 400
    assert db.scalar(select(func.count()).select_from(Patient).where(Patient.is_demo.is_(False))) == 0
    assert all(patient.clinical_notes for patient in db.scalars(select(Patient)))


def test_seed_is_skipped_when_data_exists(seeded):
    db, _ = seeded
    assert seed_demo_data(db, now=NOW)["status"] == "skipped"


def test_history_ends_today_and_never_in_the_future(seeded):
    db, _ = seeded
    newest = db.scalar(select(func.max(AssessmentSession.created_at)))
    oldest = db.scalar(select(func.min(AssessmentSession.created_at)))
    assert NOW - timedelta(days=1) <= newest <= NOW
    assert NOW - timedelta(weeks=13) <= oldest <= NOW - timedelta(weeks=6)


def test_stored_indicators_are_computed_from_stored_samples(seeded):
    db, _ = seeded
    session = db.scalars(select(AssessmentSession).where(AssessmentSession.acquisition_mode == "combined")).first()
    samples = db.scalars(select(SensorSample).where(SensorSample.session_id == session.id)).all()
    recomputed = compute_board_metrics(samples)

    # Firmware packets arrive every 205-245 ms: about 4.5 Hz over 30 s.
    assert 120 <= len(samples) <= 147
    assert recomputed["board_stability_score"] == session.board_stability_score
    assert recomputed["path_length"] == session.path_length


def test_webcam_sessions_have_posture_but_no_board_data(seeded):
    db, _ = seeded
    session = db.scalars(select(AssessmentSession).where(AssessmentSession.acquisition_mode == "webcam")).first()
    board_samples = db.scalar(select(func.count()).select_from(SensorSample).where(SensorSample.session_id == session.id))
    posture_samples = db.scalar(select(func.count()).select_from(PostureSample).where(PostureSample.session_id == session.id))

    assert board_samples == 0
    assert posture_samples == 150
    assert session.board_stability_score is None
    assert session.total_balance_score == session.posture_stability_score


def test_every_status_is_represented(seeded):
    db, _ = seeded
    statuses = set(db.scalars(select(AssessmentSession.status)))
    assert {"Stable", "Improving", "Follow-up", "Declining"} <= statuses


def visit_pairs(db):
    sessions = db.scalars(
        select(AssessmentSession)
        .where(AssessmentSession.test_type == "static")
        .order_by(AssessmentSession.patient_id, AssessmentSession.created_at)
    ).all()
    return [
        (first, second)
        for first, second in zip(sessions, sessions[1:])
        if first.patient_id == second.patient_id
        and (first.visual_condition, second.visual_condition) == ("eyes_open", "eyes_closed")
        and second.created_at - first.created_at <= timedelta(minutes=10)
    ]


def test_every_visit_records_an_eyes_open_and_eyes_closed_pair(seeded):
    db, _ = seeded
    visits = db.scalar(
        select(func.count()).select_from(AssessmentSession).where(
            AssessmentSession.test_type == "static", AssessmentSession.visual_condition == "eyes_open"
        )
    )
    pairs = visit_pairs(db)
    assert len(pairs) == visits
    assert all(second.ellipse_area_95 is not None for first, second in pairs if first.acquisition_mode == "combined")


def test_romberg_quotients_follow_the_patient_profile(seeded):
    db, _ = seeded
    by_name = {patient.id: patient.full_name for patient in db.scalars(select(Patient))}
    quotients: dict[str, list[float]] = {}
    for first, second in visit_pairs(db):
        if first.ellipse_area_95 and second.ellipse_area_95:
            quotients.setdefault(by_name[first.patient_id], []).append(second.ellipse_area_95 / first.ellipse_area_95)

    def median(name):
        values = sorted(quotients[name])
        return values[len(values) // 2]

    # Proprioceptive loss makes standing depend on vision; cerebellar ataxia does not.
    assert median("Abdelkader Tazi") > 2.0
    assert median("Karim El Fassi") < 1.3
    # Vestibular compensation: the quotient falls over the programme.
    assert quotients["Nadia Benali"][0] > quotients["Nadia Benali"][-1] + 0.6


def test_sway_signature_matches_the_pathology(seeded):
    db, _ = seeded

    def mean_axes(name):
        patient = db.scalars(select(Patient).where(Patient.full_name == name)).one()
        sessions = [s for s in patient.sessions if s.mean_sway_ap is not None]
        return sum(s.mean_sway_ap for s in sessions) / len(sessions), sum(s.mean_sway_ml for s in sessions) / len(sessions)

    stroke_ap, stroke_ml = mean_axes("Youssef Amrani")
    parkinson_ap, parkinson_ml = mean_axes("Hassan Ouali")
    assert stroke_ml > stroke_ap
    assert parkinson_ap > parkinson_ml


def test_trajectories_improve_hold_or_decline(seeded):
    db, _ = seeded

    def eyes_open_scores(name):
        patient = db.scalars(select(Patient).where(Patient.full_name == name)).one()
        sessions = sorted(
            (s for s in patient.sessions if s.test_type == "static" and s.visual_condition == "eyes_open"), key=lambda s: s.created_at
        )
        return [s.total_balance_score for s in sessions]

    improving, stable, declining = eyes_open_scores("Nadia Benali"), eyes_open_scores("Hassan Ouali"), eyes_open_scores("Salma Idrissi")
    assert improving[-1] - improving[0] > 20
    assert abs(stable[-1] - stable[0]) < 8
    assert declining[-1] < max(declining) - 8


def test_rehabilitation_difficulty_steps_up_with_good_results(seeded):
    db, _ = seeded
    sessions = db.scalars(select(RehabGameSession).order_by(RehabGameSession.created_at)).all()
    assert len(sessions) >= 100
    by_exercise: dict[tuple[int, str], list[RehabGameSession]] = {}
    for session in sessions:
        by_exercise.setdefault((session.patient_id, session.game_type), []).append(session)
    for runs in by_exercise.values():
        assert runs[0].difficulty == "intro"
        for previous, current in zip(runs, runs[1:]):
            step = DIFFICULTIES.index(current.difficulty) - DIFFICULTIES.index(previous.difficulty)
            assert step in (-1, 0, 1)
            if step == 1:
                assert previous.score >= 78
    assert {"standard", "advanced"} <= {session.difficulty for session in sessions}


def test_exercise_indicators_match_what_each_game_records(seeded):
    db, _ = seeded
    for session in db.scalars(select(RehabGameSession)):
        hold = session.game_type in HOLD_EXERCISES
        assert (session.targets_hit is not None) == (not hold)
        assert (session.exits is not None) == hold
        quality_names = EXERCISE_QUALITY[session.game_type]
        assert (session.accuracy is not None) == ("accuracy" in quality_names)
        assert (session.stability is not None) == ("stability" in quality_names)
        assert (session.smoothness is not None) == ("smoothness" in quality_names)
        assert (session.reaction_time_ms is not None) == ("reaction" in quality_names)
        assert 0 <= session.score <= 100


def test_seeded_scores_follow_the_app_formula(seeded):
    """score = success x (0.6 + 0.4 x quality), quality being the mean of the exercise's indicators."""
    db, _ = seeded
    for session in db.scalars(select(RehabGameSession)):
        values = []
        for name in EXERCISE_QUALITY[session.game_type]:
            if name == "reaction":
                limit = REACTION_LIMIT_MS[session.game_type][session.difficulty]
                values.append(min(100.0, max(0.0, 100 * (1 - (session.reaction_time_ms - 400) / (limit - 400)))))
            else:
                values.append(getattr(session, name))
        quality = sum(values) / len(values)
        assert abs(session.score - session.success_rate * (0.6 + 0.4 * quality / 100)) <= 0.6
        if session.targets_hit is not None:
            total = session.targets_hit + session.targets_missed
            assert session.success_rate == round(100 * session.targets_hit / total, 1)

def test_the_last_visits_of_advanced_patients_cover_all_four_conditions(seeded):
    db, _ = seeded
    closed = db.scalars(
        select(AssessmentSession).where(AssessmentSession.test_type == "dynamic", AssessmentSession.visual_condition == "eyes_closed")
    ).all()
    assert closed
    for trial in closed:
        same_visit = {
            (item.test_type, item.visual_condition)
            for item in db.scalars(select(AssessmentSession).where(AssessmentSession.patient_id == trial.patient_id))
            if abs(item.created_at - trial.created_at) <= timedelta(minutes=40)
        }
        assert len(same_visit) == 4
