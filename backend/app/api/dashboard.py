from __future__ import annotations

from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from statistics import median

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Patient, Session as AssessmentSession
from app.services.clinical_status import headline_session, is_reference, is_simulated


router = APIRouter(prefix="/dashboard", tags=["dashboard"])


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def patient_status(sessions: list[AssessmentSession]) -> str:
    headline = headline_session(sessions)
    return headline.status if headline else "No sessions"


def session_payload(session: AssessmentSession) -> dict:
    return {
        "id": session.id,
        "patient_id": session.patient_id,
        "date": session.created_at,
        "test_type": session.test_type,
        "vision_condition": session.visual_condition,
        "acquisition_mode": session.acquisition_mode,
        "balance_score": session.total_balance_score,
        "posture_score": session.posture_stability_score,
        "stability_score": session.board_stability_score,
        "ap_sway": session.mean_sway_ap,
        "ml_sway": session.mean_sway_ml,
        "sway_velocity": session.sway_velocity,
        "instability_events": session.instability_events,
        "trunk_deviation": session.trunk_deviation,
        "status": session.status,
    }


def sessions_by_patient(db: Session) -> tuple[list[Patient], dict[int, list[AssessmentSession]]]:
    patients = list(db.scalars(select(Patient).order_by(Patient.id)))
    # Simulated (demo mode) sessions never describe a patient, so no dashboard figure uses them.
    sessions = list(db.scalars(select(AssessmentSession).where(AssessmentSession.acquisition_mode != "demo").order_by(AssessmentSession.created_at.asc())))
    grouped: dict[int, list[AssessmentSession]] = defaultdict(list)
    for session in sessions:
        grouped[session.patient_id].append(session)
    return patients, grouped


@router.get("/kpis")
def dashboard_kpis(db: Session = Depends(get_db)) -> dict:
    patients, grouped = sessions_by_patient(db)
    sessions = [session for items in grouped.values() for session in items if session.total_balance_score is not None]
    now = now_utc()
    week_start = now - timedelta(days=7)
    month_start = now - timedelta(days=30)
    previous_month_start = now - timedelta(days=60)
    # A visit is one patient's trials of one day; a visit records several trials (eyes open,
    # eyes closed, dynamic), so counting trials would triple the clinic's activity.
    week_visits = {(session.patient_id, session.created_at.date()) for session in sessions if session.created_at >= week_start}
    today_visits = {session.patient_id for session in sessions if session.created_at.date() == now.date()}
    # Clinic averages compare like with like: reference-protocol trials only.
    reference = [session for session in sessions if is_reference(session)]
    month_scores = [session.total_balance_score for session in reference if session.created_at >= month_start]
    previous_scores = [
        session.total_balance_score
        for session in reference
        if previous_month_start <= session.created_at < month_start
    ]
    avg_score = round(sum(month_scores) / len(month_scores), 1) if month_scores else None
    previous_avg = round(sum(previous_scores) / len(previous_scores), 1) if previous_scores else avg_score
    trend_value = round((avg_score or 0) - (previous_avg or 0), 1) if avg_score is not None and previous_avg is not None else 0
    status_counts = Counter(patient_status(grouped.get(patient.id, [])) for patient in patients)
    inactive = {
        patient.id
        for patient in patients
        if not grouped.get(patient.id) or grouped[patient.id][-1].created_at < month_start
    }
    needs_attention = {
        patient.id for patient in patients if patient_status(grouped.get(patient.id, [])) in {"Follow-up", "Declining"}
    }
    sparkline = weekly_trend(reference, 8)
    last_7_days = []
    for offset in range(6, -1, -1):
        date = now.date() - timedelta(days=offset)
        last_7_days.append(
            {
                "date": date.isoformat(),
                "count": sum(1 for session in sessions if session.created_at.date() == date),
            }
        )
    return {
        "total_patients": len(patients),
        "active_patients": sum(1 for items in grouped.values() if items and items[-1].created_at >= month_start),
        "follow_up_queue": len(needs_attention | inactive),
        "average_score": avg_score,
        "visits_today": len(today_visits),
        "visits_this_week": len(week_visits),
        "trend_direction": "up" if trend_value >= 0 else "down",
        "trend_value": abs(trend_value),
        "declining_count": status_counts["Declining"],
        "no_recent_count": len(inactive),
        "score_sparkline": sparkline,
        "weekly_bars": last_7_days,
    }


@router.get("/clinic-trend")
def clinic_trend(weeks: int = Query(default=12, ge=4, le=26), db: Session = Depends(get_db)) -> list[dict]:
    sessions = list(db.scalars(select(AssessmentSession).where(AssessmentSession.total_balance_score.is_not(None))))
    return weekly_trend([session for session in sessions if is_reference(session) and not is_simulated(session)], weeks)


def weekly_trend(sessions: list[AssessmentSession], weeks: int) -> list[dict]:
    # Whole weeks ending today, so the last point is never a week that has only just begun.
    start = now_utc() - timedelta(weeks=weeks) + timedelta(days=1)
    buckets: list[dict] = []
    for index in range(weeks):
        week_start = (start + timedelta(weeks=index)).date()
        week_end = week_start + timedelta(days=7)
        scores = [
            session.total_balance_score
            for session in sessions
            if session.total_balance_score is not None and week_start <= session.created_at.date() < week_end
        ]
        buckets.append(
            {
                "week_start": week_start.isoformat(),
                "avg_score": round(sum(scores) / len(scores), 1) if scores else None,
                "median_score": round(median(scores), 1) if scores else None,
                "session_count": len(scores),
            }
        )
    return buckets


@router.get("/patient-status-distribution")
def patient_status_distribution(db: Session = Depends(get_db)) -> dict:
    patients, grouped = sessions_by_patient(db)
    counts = Counter(patient_status(grouped.get(patient.id, [])) for patient in patients)
    return {
        "stable": counts["Stable"],
        "improving": counts["Improving"],
        "follow_up": counts["Follow-up"],
        "declining": counts["Declining"],
        "no_sessions": counts["No sessions"],
    }


@router.get("/recent-assessments")
def recent_assessments(limit: int = Query(default=8, ge=1, le=20), db: Session = Depends(get_db)) -> list[dict]:
    sessions = list(
        db.scalars(
            select(AssessmentSession)
            .where(AssessmentSession.total_balance_score.is_not(None), AssessmentSession.acquisition_mode != "demo")
            .order_by(AssessmentSession.created_at.desc())
            .limit(limit)
        )
    )
    payloads = []
    for session in sessions:
        patient = db.get(Patient, session.patient_id)
        history = list(
            db.scalars(
                select(AssessmentSession)
                .where(AssessmentSession.patient_id == session.patient_id)
                .where(AssessmentSession.test_type == session.test_type)
                .where(AssessmentSession.visual_condition == session.visual_condition)
                .where(AssessmentSession.created_at <= session.created_at)
                .order_by(AssessmentSession.created_at.desc())
                .limit(4)
            )
        )
        item = session_payload(session)
        item["patient_name"] = patient.full_name
        item["patient_code"] = patient.patient_code
        item["score_history"] = [
            {"session_id": value.id, "score": value.total_balance_score}
            for value in reversed(history)
            if value.total_balance_score is not None
        ]
        payloads.append(item)
    return payloads
