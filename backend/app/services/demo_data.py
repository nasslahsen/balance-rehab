"""Demo clinic: 11 fictional patients followed for 2 to 12 weeks, histories ending today.

Each patient has a written profile (pathology, goal, notes), a balance trajectory over the
programme, a Romberg quotient and a sway signature. Visits record a static eyes-open trial, an
eyes-closed trial a few minutes later (Romberg pair) and, once the patient is ready, a dynamic
trial, later with the eyes closed too. Rehabilitation sessions follow a per-patient programme whose
difficulty steps up after two good runs and back down after a poor one.

Sessions are generated as raw samples (board sway at the firmware's irregular 4-5 Hz, webcam
posture at 5 Hz) and every stored indicator is computed from them with the functions that process
live recordings, so each number in the app traces back to a signal. See docs/methods.md, section 5.

Usage (from backend/): python -m app.services.demo_data [--reset]
"""

from __future__ import annotations

import argparse
import math
import random
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import Patient, PostureSample, RehabGameSession, Report, SensorSample
from app.models import Session as AssessmentSession
from app.services.board_metrics import SWAY_PENALTY_PER_CM, compute_board_metrics
from app.services.clinical_status import classify_session, composite_score
from app.services.posture_metrics import compute_posture_metrics, posture_score

SEED = 20261004
SESSION_SECONDS = 30
POSTURE_HZ = 5
# Firmware packet spacing: four sequential reads 50 ms apart plus echo times (docs/methods.md 7.1).
PACKET_INTERVAL_MS = (205, 245)
POSTURE_COEFFICIENTS = (2.1, 1.4, 1.2, 0.8)
# Removing the support ring makes the board freer: the ellipse area grows by this factor.
DYNAMIC_AREA_FACTOR = 1.8
# Firmware and server each smooth with this EMA weight (docs/methods.md 3.1).
EMA_WEIGHT = 0.28
# Day-to-day spread of a ratio between two trials of the same visit (log-normal sigma).
TRIAL_RATIO_SPREAD = 0.12
EYES_CLOSED_POSTURE_PENALTY = 2.0
DIFFICULTIES = ("intro", "standard", "advanced")
DIFFICULTY_OFFSET = {"intro": 7.0, "standard": 0.0, "advanced": -9.0}
DIFFICULTY_DURATION = {"intro": 45, "standard": 60, "advanced": 90}
PROMOTE_AFTER = 78.0
DEMOTE_BELOW = 45.0


@dataclass(frozen=True)
class Profile:
    name: str
    sex: str
    age: int
    height_cm: int
    weight_kg: int
    dominant_side: str
    pathology: str
    goal: str
    notes: str
    weeks: float
    visits_per_week: int
    # (fraction of the programme, static eyes-open total score), linearly interpolated
    trajectory: tuple[tuple[float, float], ...]
    # Romberg quotient on the 95 % ellipse area, at the start and at the end of the programme
    romberg: tuple[float, float]
    # Relative AP and ML sway amplitude: ML-dominant after stroke, AP-dominant in Parkinson's
    axis_gain: tuple[float, float]
    exercises: tuple[str, ...]
    dynamic_from: float | None = None
    day_noise: float = 2.0
    webcam_only_share: float = 0.1
    invalid_packet_share: float = 0.01
    rehab_per_week: int = 2
    rehab_stops_at: float = 1.0
    reports: tuple[float, ...] = field(default=(1.0,))


PROFILES: tuple[Profile, ...] = (
    Profile(
        name="Nadia Benali", sex="Female", age=46, height_cm=164, weight_kg=61, dominant_side="Right",
        pathology="Vestibular disorder", goal="Improve static balance",
        notes="Right vestibular neuritis, onset 3 weeks before referral. Gaze stabilisation exercises at home.",
        weeks=8, visits_per_week=1, trajectory=((0, 54), (0.5, 72), (1, 84)), romberg=(2.9, 1.6),
        axis_gain=(1.0, 0.8), exercises=("stability_challenge", "weight_shift_trainer", "path_following"),
        dynamic_from=0.5, reports=(0.0, 0.35, 0.7, 1.0),
    ),
    Profile(
        name="Youssef Amrani", sex="Male", age=67, height_cm=172, weight_kg=81, dominant_side="Right",
        pathology="Stroke", goal="Postural control training",
        notes="Left MCA ischaemic stroke, right hemiparesis. Walks with a cane. Weight bearing shifted to the left.",
        weeks=12, visits_per_week=1, trajectory=((0, 44), (0.6, 58), (1, 66)), romberg=(1.5, 1.4),
        axis_gain=(0.65, 1.0), exercises=("weight_shift_trainer", "reach_touch", "stability_challenge"),
        day_noise=2.5, reports=(0.5, 1.0),
    ),
    Profile(
        name="Hassan Ouali", sex="Male", age=72, height_cm=168, weight_kg=70, dominant_side="Right",
        pathology="Parkinson's disease", goal="Reduce fall risk",
        notes="Idiopathic Parkinson's disease, Hoehn and Yahr stage 2.5. Sessions scheduled one hour after levodopa.",
        weeks=10, visits_per_week=1, trajectory=((0, 61), (0.5, 63), (1, 62)), romberg=(1.3, 1.3),
        axis_gain=(1.0, 0.6), exercises=("weight_shift_trainer", "squat_trainer", "path_following"),
        day_noise=2.5,
    ),
    Profile(
        name="Salma Idrissi", sex="Female", age=39, height_cm=166, weight_kg=58, dominant_side="Right",
        pathology="Multiple sclerosis", goal="Improve dynamic balance",
        notes="Relapsing-remitting MS. Reports increased fatigue and paraesthesia in the last three weeks; neurology review requested.",
        weeks=9, visits_per_week=1, trajectory=((0, 70), (0.55, 76), (0.75, 70), (1, 59)), romberg=(1.7, 2.3),
        axis_gain=(0.9, 0.9), exercises=("stability_challenge", "path_following", "reach_touch"),
        dynamic_from=0.2, rehab_stops_at=0.85,
    ),
    Profile(
        name="Mehdi Lahlou", sex="Male", age=24, height_cm=181, weight_kg=76, dominant_side="Right",
        pathology="Ankle instability", goal="Proprioceptive training",
        notes="Recurrent right ankle sprains (football). Return-to-sport programme.",
        weeks=6, visits_per_week=2, trajectory=((0, 72), (1, 91)), romberg=(1.6, 1.3),
        axis_gain=(0.8, 1.0), exercises=("single_leg_balance", "obstacle_avoidance", "balance_maze"),
        dynamic_from=0.0, day_noise=1.5, webcam_only_share=0.0, rehab_per_week=3,
    ),
    Profile(
        name="Fatima Zahra Kettani", sex="Female", age=63, height_cm=158, weight_kg=72, dominant_side="Right",
        pathology="Post-surgery rehabilitation", goal="Rehabilitation follow-up",
        notes="Left total knee arthroplasty. Full weight bearing allowed from week 2.",
        weeks=8, visits_per_week=1, trajectory=((0, 55), (0.4, 68), (1, 79)), romberg=(1.5, 1.4),
        axis_gain=(0.8, 1.0), exercises=("squat_trainer", "weight_shift_trainer", "stability_challenge"),
        dynamic_from=0.6,
    ),
    Profile(
        name="Aicha Bennani", sex="Female", age=81, height_cm=154, weight_kg=59, dominant_side="Right",
        pathology="Fall prevention", goal="Reduce fall risk",
        notes="Two falls at home in the past year. Cataract surgery planned. Lives alone.",
        weeks=10, visits_per_week=1, trajectory=((0, 57), (1, 60)), romberg=(2.1, 2.0),
        axis_gain=(1.0, 0.8), exercises=("stability_challenge", "reach_touch", "balloon_pop"),
        day_noise=2.5, webcam_only_share=0.2,
    ),
    Profile(
        name="Abdelkader Tazi", sex="Male", age=69, height_cm=170, weight_kg=86, dominant_side="Right",
        pathology="Peripheral neuropathy", goal="Proprioceptive training",
        notes="Type 2 diabetes, distal sensory polyneuropathy. Reduced vibration sense at both ankles.",
        weeks=11, visits_per_week=1, trajectory=((0, 64), (0.5, 61), (1, 55)), romberg=(2.4, 2.8),
        axis_gain=(1.0, 0.85), exercises=("stability_challenge", "weight_shift_trainer"),
        rehab_per_week=1,
    ),
    Profile(
        name="Karim El Fassi", sex="Male", age=54, height_cm=176, weight_kg=74, dominant_side="Left",
        pathology="Cerebellar ataxia", goal="Postural control training",
        notes="Spinocerebellar ataxia. Wide-based stance; little change with the eyes closed.",
        weeks=9, visits_per_week=1, trajectory=((0, 47), (1, 49)), romberg=(1.15, 1.1),
        axis_gain=(0.95, 1.0), exercises=("stability_challenge", "reach_touch"),
        day_noise=3.0, invalid_packet_share=0.03,
    ),
    Profile(
        name="Lina Haddad", sex="Female", age=19, height_cm=167, weight_kg=56, dominant_side="Right",
        pathology="Concussion", goal="Improve dynamic balance",
        notes="Sport-related concussion (basketball). Graded return to activity, no headache since week 2.",
        weeks=6, visits_per_week=2, trajectory=((0, 61), (0.5, 80), (1, 88)), romberg=(1.9, 1.3),
        axis_gain=(1.0, 0.9), exercises=("path_following", "balloon_pop", "obstacle_avoidance"),
        dynamic_from=0.3, day_noise=1.8, webcam_only_share=0.0,
    ),
    Profile(
        name="Omar Mansouri", sex="Male", age=35, height_cm=178, weight_kg=83, dominant_side="Right",
        pathology="Orthopedic injury", goal="Improve static balance",
        notes="Right tibial plateau fracture, internal fixation. Partial weight bearing until week 6.",
        weeks=1.2, visits_per_week=2, trajectory=((0, 52), (1, 56)), romberg=(1.5, 1.5),
        axis_gain=(0.8, 1.0), exercises=("stability_challenge", "weight_shift_trainer"),
        webcam_only_share=0.0, rehab_per_week=2,
    ),
)


@dataclass(frozen=True)
class GeneratedSession:
    session: AssessmentSession
    sensor_samples: list[dict]
    posture_samples: list[dict]


def seed_demo_data(db: Session, *, reset: bool = False, now: datetime | None = None) -> dict[str, int | str]:
    if reset:
        clear_all(db)
    elif db.scalar(select(Patient.id).limit(1)) is not None:
        return {"status": "skipped", "patients": db.query(Patient).count()}

    rng = random.Random(SEED)
    now = (now or datetime.now(timezone.utc)).replace(microsecond=0)
    counts = {"patients": 0, "sessions": 0, "rehab_sessions": 0, "reports": 0}

    for index, profile in enumerate(PROFILES):
        patient = build_patient(index, profile, now)
        db.add(patient)
        db.flush()
        counts["patients"] += 1

        generated = build_history(rng, patient.id, profile, now)
        for item in generated:
            db.add(item.session)
        db.flush()
        for item in generated:
            if item.sensor_samples:
                db.execute(SensorSample.__table__.insert(), [{**row, "session_id": item.session.id} for row in item.sensor_samples])
            db.execute(PostureSample.__table__.insert(), [{**row, "session_id": item.session.id} for row in item.posture_samples])
        counts["sessions"] += len(generated)

        rehab_sessions = build_rehab_sessions(rng, patient.id, profile, generated, now)
        db.add_all(rehab_sessions)
        counts["rehab_sessions"] += len(rehab_sessions)

        for report in build_reports(rng, patient.id, profile, generated, now, first_number=2601 + counts["reports"]):
            db.add(report)
            counts["reports"] += 1

    db.commit()
    return {"status": "seeded", **counts}


def clear_all(db: Session) -> None:
    for model in (Report, SensorSample, PostureSample, RehabGameSession, AssessmentSession, Patient):
        db.execute(delete(model))
    db.commit()


def build_patient(index: int, profile: Profile, now: datetime) -> Patient:
    created = now - timedelta(days=round(profile.weeks * 7) + 2)
    return Patient(
        patient_code=f"BR-{1064 + index}",
        full_name=profile.name,
        age=profile.age,
        sex=profile.sex,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        dominant_side=profile.dominant_side,
        pathology=profile.pathology,
        clinical_goal=profile.goal,
        clinical_notes=profile.notes,
        is_demo=True,
        created_at=created,
        updated_at=created,
    )


def interpolate(points: tuple[tuple[float, float], ...], fraction: float) -> float:
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if fraction <= x1:
            return y0 + (y1 - y0) * (fraction - x0) / (x1 - x0)
    return points[-1][1]


def visit_dates(rng: random.Random, profile: Profile, now: datetime) -> list[datetime]:
    """Visits on regular weekdays across the programme, the last one within the past few days."""
    count = max(2, round(profile.weeks * profile.visits_per_week))
    last = now - timedelta(days=rng.randint(0, 3))
    span = timedelta(days=profile.weeks * 7)
    dates = []
    for index in range(count):
        day = last - span * (1 - index / (count - 1))
        at = day.replace(hour=rng.choice((9, 10, 11, 14, 15, 16)), minute=rng.choice((0, 15, 30, 45)), second=0)
        dates.append(min(at, now - timedelta(minutes=20)))
    return dates


def build_history(rng: random.Random, patient_id: int, profile: Profile, now: datetime) -> list[GeneratedSession]:
    dates = visit_dates(rng, profile, now)
    # Each patient sways at a characteristic slow frequency, inside the band the board carries.
    frequency_hz = rng.uniform(0.1, 0.18)
    history: dict[tuple[str, str], list[float]] = {}
    generated = []
    for visit, started in enumerate(dates):
        fraction = visit / (len(dates) - 1)
        ability = interpolate(profile.trajectory, fraction) + rng.gauss(0, profile.day_noise)
        quotient = profile.romberg[0] + (profile.romberg[1] - profile.romberg[0]) * fraction
        mode = "webcam" if rng.random() < profile.webcam_only_share else "combined"
        eyes_open = build_session(rng, patient_id, profile, frequency_hz, mode, "static", "eyes_open", ability, started)
        area = eyes_open.session.ellipse_area_95
        trials = [eyes_open]
        trials.append(
            build_session(
                rng, patient_id, profile, frequency_hz, mode, "static", "eyes_closed", ability, started + timedelta(minutes=rng.randint(3, 6)),
                target_area=area and area * quotient * trial_ratio(rng), posture_penalty=EYES_CLOSED_POSTURE_PENALTY,
            )
        )
        if profile.dynamic_from is not None and fraction >= profile.dynamic_from:
            trials.append(
                build_session(
                    rng, patient_id, profile, frequency_hz, mode, "dynamic", "eyes_open", ability, started + timedelta(minutes=rng.randint(9, 14)),
                    target_area=area and area * DYNAMIC_AREA_FACTOR * trial_ratio(rng), posture_penalty=1.0,
                )
            )
            if fraction >= (1 + profile.dynamic_from) / 2:
                # Last step of the programme. Its own random stream leaves every other trial unchanged.
                own_rng = random.Random(f"{profile.name}-{visit}")
                trials.append(
                    build_session(
                        own_rng, patient_id, profile, frequency_hz, mode, "dynamic", "eyes_closed", ability,
                        trials[-1].session.created_at + timedelta(minutes=own_rng.randint(3, 6)),
                        target_area=area and area * DYNAMIC_AREA_FACTOR * quotient * trial_ratio(own_rng), posture_penalty=EYES_CLOSED_POSTURE_PENALTY,
                    )
                )
        for item in trials:
            item.session.created_at = item.session.updated_at = min(item.session.created_at, now - timedelta(minutes=1))
            previous = history.setdefault((item.session.test_type, item.session.visual_condition), [])
            item.session.status = classify_session(item.session.total_balance_score, previous)
            previous.append(item.session.total_balance_score)
            generated.append(item)
    return generated


def trial_ratio(rng: random.Random) -> float:
    return math.exp(rng.gauss(0, TRIAL_RATIO_SPREAD))


def build_session(
    rng: random.Random,
    patient_id: int,
    profile: Profile,
    frequency_hz: float,
    mode: str,
    test_type: str,
    visual_condition: str,
    ability: float,
    created_at: datetime,
    *,
    target_area: float | None = None,
    posture_penalty: float = 0.0,
) -> GeneratedSession:
    """One trial. The static eyes-open trial sets the day's sway from the patient's ability; the
    eyes-closed and dynamic trials are scaled to an ellipse area relative to it."""
    posture_target = clamp(ability - posture_penalty + rng.gauss(0, 2.5), 38.0, 97.0)
    posture_rows = posture_stream(rng, posture_target)
    posture = compute_posture_metrics([_Row(row) for row in posture_rows])

    sensor_rows: list[dict] = []
    board = {}
    if mode == "combined":
        board_target = clamp((ability - 0.4 * posture["posture_stability_score"]) / 0.6, 30.0, 97.0)
        sensor_rows = sway_stream(rng, profile, frequency_hz, (100 - board_target) / SWAY_PENALTY_PER_CM)
        if target_area:
            sensor_rows = rescale_sway(sensor_rows, math.sqrt(target_area / board_metrics(sensor_rows)["ellipse_area_95"]))
        board = board_metrics(sensor_rows)

    session = AssessmentSession(
        patient_id=patient_id,
        acquisition_mode=mode,
        is_demo=True,
        test_type=test_type,
        support_ring="removed" if test_type == "dynamic" else "installed",
        visual_condition=visual_condition,
        duration_seconds=SESSION_SECONDS,
        total_balance_score=composite_score(board.get("board_stability_score"), posture["posture_stability_score"]),
        session_status="complete",
        created_at=created_at,
        updated_at=created_at,
        **board,
        **posture,
    )
    return GeneratedSession(session, sensor_rows, posture_rows)


def sway_stream(rng: random.Random, profile: Profile, frequency_hz: float, mean_resultant: float) -> list[dict]:
    """Board AP/ML (cm) at the firmware's irregular packet rate.

    Quiet standing is modelled as two noise-driven damped oscillators near the patient's sway
    frequency (0.1-0.18 Hz), then passed through the two EMA stages of the real chain, so the
    signal has the bandwidth of a live recording (docs/methods.md 7.1). Each axis is scaled to the
    patient's AP/ML signature and the pair to the target mean resultant sway. A few packets have an
    out-of-range sensor: they keep their timestamp but carry no sway, as on the real board.
    """
    times = [0]
    while times[-1] < SESSION_SECONDS * 1000:
        times.append(times[-1] + rng.randint(*PACKET_INTERVAL_MS))
    times = times[:-1]

    omega = 2 * math.pi * frequency_hz * rng.uniform(0.92, 1.08)
    damping = 0.6
    position = [0.0, 0.0]
    velocity = [0.0, 0.0]
    smoothed = [[0.0, 0.0], [0.0, 0.0]]
    axes: tuple[list[float], list[float]] = ([], [])
    previous = 0
    for timestamp in times:
        dt = max(0.05, (timestamp - previous) / 1000)
        previous = timestamp
        for axis in (0, 1):
            acceleration = -omega**2 * position[axis] - 2 * damping * omega * velocity[axis]
            velocity[axis] += acceleration * dt + rng.gauss(0, math.sqrt(dt))
            position[axis] += velocity[axis] * dt
            smoothed[0][axis] += EMA_WEIGHT * (position[axis] - smoothed[0][axis])
            smoothed[1][axis] += EMA_WEIGHT * (smoothed[0][axis] - smoothed[1][axis])
            axes[axis].append(smoothed[1][axis])

    shaped = []
    for values, gain in zip(axes, profile.axis_gain):
        centre = sum(values) / len(values)
        spread = math.sqrt(sum((value - centre) ** 2 for value in values) / len(values)) or 1.0
        shaped.append([gain * (value - centre) / spread for value in values])
    points = list(zip(*shaped))
    scale = mean_resultant / (sum(math.hypot(ap, ml) for ap, ml in points) / len(points))
    rows = []
    for timestamp, (ap, ml) in zip(times, points):
        valid = rng.random() >= profile.invalid_packet_share
        rows.append(
            {
                "timestamp_ms": timestamp,
                "anterior_posterior_sway": round(ap * scale, 3) if valid else None,
                "medial_lateral_sway": round(ml * scale, 3) if valid else None,
            }
        )
    return rows


def rescale_sway(rows: list[dict], factor: float) -> list[dict]:
    return [
        {
            **row,
            "anterior_posterior_sway": None if row["anterior_posterior_sway"] is None else round(row["anterior_posterior_sway"] * factor, 3),
            "medial_lateral_sway": None if row["medial_lateral_sway"] is None else round(row["medial_lateral_sway"] * factor, 3),
        }
        for row in rows
    ]


def board_metrics(rows: list[dict]) -> dict:
    return compute_board_metrics([_Row(row) for row in rows])


def posture_stream(rng: random.Random, target_score: float) -> list[dict]:
    """Webcam posture indicators whose per-frame score averages close to the target."""
    weights = [rng.uniform(0.6, 1.4) for _ in POSTURE_COEFFICIENTS]
    total_weight = sum(weights)
    deficit = 100 - target_score
    means = [deficit * weight / total_weight / coefficient for weight, coefficient in zip(weights, POSTURE_COEFFICIENTS)]
    samples = SESSION_SECONDS * POSTURE_HZ
    drift = [0.0, 0.0, 0.0, 0.0]
    side = rng.choice((-1, 1))
    rows = []
    for index in range(samples):
        drift = [0.85 * value + rng.gauss(0, 0.12) for value in drift]
        trunk, shoulder, hip, center = (max(0.0, mean * (1 + value)) for mean, value in zip(means, drift))
        rows.append(
            {
                "timestamp_ms": round(index * 1000 / POSTURE_HZ),
                "trunk_inclination": round(trunk, 2),
                "shoulder_asymmetry": round(shoulder, 2),
                "hip_asymmetry": round(hip, 2),
                "body_center_deviation": round(center, 2),
                "posture_score": posture_score(trunk, shoulder, hip, center),
                "body_center_x": round(0.5 + side * center / 100, 4),
                "body_center_y": round(0.5 + rng.gauss(0, 0.004) + 0.002 * math.sin(index / 6), 4),
            }
        )
    return rows


def build_rehab_sessions(
    rng: random.Random, patient_id: int, profile: Profile, history: list[GeneratedSession], now: datetime
) -> list[RehabGameSession]:
    """Exercise sessions between visits. Each exercise starts at intro and steps up after two runs at
    or above PROMOTE_AFTER at its level, or back down after a run below DEMOTE_BELOW."""
    visits = sorted({item.session.created_at for item in history if item.session.test_type == "static" and item.session.visual_condition == "eyes_open"})
    start, end = visits[0], visits[-1]
    span_days = max(1.0, (end - start).total_seconds() / 86400)
    count = max(1, round(span_days / 7 * profile.rehab_per_week))
    level = {exercise: 0 for exercise in profile.exercises}
    streak = {exercise: 0 for exercise in profile.exercises}
    repetitions = {exercise: 0 for exercise in profile.exercises}
    sessions = []
    for index in range(count):
        fraction = (index + 0.5) / count
        if fraction > profile.rehab_stops_at:
            break
        created_at = (start + timedelta(days=span_days * fraction + rng.uniform(-0.4, 0.4))).replace(
            hour=rng.choice((10, 11, 14, 15, 16, 17)), minute=rng.choice((0, 10, 20, 30, 40, 50)), second=0
        )
        if created_at >= now or created_at <= start:
            continue
        exercise = profile.exercises[index % len(profile.exercises)]
        difficulty = DIFFICULTIES[level[exercise]]
        ability = interpolate(profile.trajectory, fraction)
        learning = min(8.0, 1.5 * repetitions[exercise])
        score = clamp(ability + DIFFICULTY_OFFSET[difficulty] + learning + rng.gauss(0, 4.0), 15.0, 98.0)
        repetitions[exercise] += 1
        session = rehab_session(rng, patient_id, exercise, difficulty, score, ability, created_at)
        sessions.append(session)
        score = session.score

        if score >= PROMOTE_AFTER:
            streak[exercise] += 1
            if streak[exercise] >= 2 and level[exercise] < len(DIFFICULTIES) - 1:
                level[exercise] += 1
                streak[exercise] = 0
        else:
            streak[exercise] = 0
            if score < DEMOTE_BELOW and level[exercise] > 0:
                level[exercise] -= 1
    return sessions


# Rehabilitation scoring, as in the app (frontend/src/pages/rehabilitation/engine): Success is the
# share of the task completed, Quality the mean of the exercise's quality indicators, and
# score = Success x (0.6 + 0.4 x Quality / 100).
SUCCESS_SHARE = 0.6
QUALITY_SHARE = 0.4
REACTION_CEILING_MS = 400
EXERCISE_QUALITY = {
    "stability_challenge": ("stability",),
    "weight_shift_trainer": ("accuracy", "reaction"),
    "path_following": ("accuracy", "smoothness"),
    "balance_maze": ("accuracy", "smoothness"),
    "reach_touch": ("reaction", "stability"),
    "balloon_pop": ("reaction", "stability"),
    "squat_trainer": ("stability", "smoothness"),
    "single_leg_balance": ("stability",),
    "obstacle_avoidance": ("reaction",),
}
HOLD_EXERCISES = {"stability_challenge", "single_leg_balance"}
# Seconds a run spends on each task unit (target, gate, turn, squat, wall) at each level, from
# the level settings in engine/levels.js and the pace of an engaged patient.
UNIT_SECONDS = {
    "weight_shift_trainer": {"intro": 3.2, "standard": 3.8, "advanced": 4.4},
    "path_following": {"intro": 4.0, "standard": 3.0, "advanced": 2.3},
    "balance_maze": {"intro": 4.0, "standard": 3.0, "advanced": 2.2},
    "reach_touch": {"intro": 1.4, "standard": 1.5, "advanced": 1.6},
    "balloon_pop": {"intro": 1.3, "standard": 1.35, "advanced": 0.75},
    "squat_trainer": {"intro": 6.0, "standard": 5.0, "advanced": 5.0},
    "obstacle_avoidance": {"intro": 3.0, "standard": 2.2, "advanced": 1.6},
}
# Time limit a reaction is scored against (target window, timeout, balloon life, wall fall).
REACTION_LIMIT_MS = {
    "weight_shift_trainer": {"intro": 6000, "standard": 5000, "advanced": 4000},
    "reach_touch": {"intro": 5000, "standard": 4000, "advanced": 3000},
    "balloon_pop": {"intro": 4000, "standard": 3000, "advanced": 2000},
    "obstacle_avoidance": {"intro": 3000, "standard": 2600, "advanced": 2200},
}


def score_from(success: float, quality: float) -> int:
    return round(clamp(success * (SUCCESS_SHARE + QUALITY_SHARE * quality / 100), 0, 100))


def rehab_session(
    rng: random.Random, patient_id: int, exercise: str, difficulty: str, score: float, ability: float, created_at: datetime
) -> RehabGameSession:
    """A run whose indicators the app's formulas can produce and whose score follows from them."""
    duration = DIFFICULTY_DURATION[difficulty]
    # Quality tracks the patient's ability; Success is what is left of the score once quality is set.
    quality = clamp(ability + rng.gauss(0, 7), 30.0, 98.0)
    success = min(100.0, score / (SUCCESS_SHARE + QUALITY_SHARE * quality / 100))
    if success >= 100.0:
        quality = clamp((score / 100 - SUCCESS_SHARE) / QUALITY_SHARE * 100, 0.0, 100.0)

    metrics = {name: None for name in ("accuracy", "stability", "smoothness", "reaction_time_ms", "exits", "targets_hit", "targets_missed")}
    if exercise in HOLD_EXERCISES:
        success = round(success, 1)
        exits = (100 - success) / 9 if exercise == "stability_challenge" else 1 + (100 - success) / 12
        metrics["exits"] = max(0, round(exits + rng.gauss(0, 0.7)))
    else:
        units = max(4, round(duration / UNIT_SECONDS[exercise][difficulty]))
        hits = min(units, max(0, round(units * success / 100)))
        success = round(100 * hits / units, 1)
        metrics.update(targets_hit=hits, targets_missed=units - hits)

    # Spread the quality over the exercise's indicators, keeping their mean.
    names = EXERCISE_QUALITY[exercise]
    spread = rng.gauss(0, 5) if len(names) > 1 else 0.0
    values = [clamp(quality + spread, 0.0, 100.0), clamp(quality - spread, 0.0, 100.0)][: len(names)]
    for name, value in zip(names, values):
        if name == "reaction":
            limit = REACTION_LIMIT_MS[exercise][difficulty]
            metrics["reaction_time_ms"] = round(REACTION_CEILING_MS + (1 - value / 100) * (limit - REACTION_CEILING_MS))
        else:
            metrics[name] = round(value, 1)
    quality = sum(values) / len(values)

    return RehabGameSession(
        patient_id=patient_id,
        game_type=exercise,
        difficulty=difficulty,
        duration_seconds=duration,
        acquisition_mode="webcam",
        score=score_from(success, quality),
        success_rate=success,
        tracking_quality=round(rng.uniform(86, 99), 1),
        created_at=created_at,
        **metrics,
    )


def build_reports(
    rng: random.Random, patient_id: int, profile: Profile, history: list[GeneratedSession], now: datetime, *, first_number: int
) -> list[Report]:
    """PDF reports generated after the visits nearest to each fraction in profile.reports."""
    eyes_open = [item.session for item in history if item.session.test_type == "static" and item.session.visual_condition == "eyes_open"]
    reports = []
    for offset, fraction in enumerate(profile.reports):
        session = eyes_open[round(fraction * (len(eyes_open) - 1))]
        reports.append(
            Report(
                report_id=f"R-{first_number + offset}",
                patient_id=patient_id,
                session_id=session.id,
                language=rng.choice(["fr", "fr", "en"]),
                acquisition_mode=session.acquisition_mode,
                generated_at=min(now, session.created_at + timedelta(minutes=rng.randint(20, 40))),
            )
        )
    return reports


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


class _Row:
    """Attribute view over a sample dict, so metric functions can read generated rows."""

    def __init__(self, data: dict) -> None:
        self.__dict__.update({"front_left": None, "front_right": None, "rear_left": None, "rear_right": None, "stability_score": None})
        self.__dict__.update(data)

    def __getattr__(self, name: str):
        return None


def main() -> None:
    from app.database import SessionLocal, init_db

    parser = argparse.ArgumentParser(description="Load the BalanceRehab demo clinic.")
    parser.add_argument("--reset", action="store_true", help="delete all existing data first, including patients you added")
    args = parser.parse_args()
    init_db()
    with SessionLocal() as db:
        print(seed_demo_data(db, reset=args.reset))


if __name__ == "__main__":
    main()
