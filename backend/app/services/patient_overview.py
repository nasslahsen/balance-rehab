from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Patient
from app.models import Session as AssessmentSession
from app.schemas import PatientRead
from app.services.clinical_status import headline_session


def patient_summary(patient: Patient, db: Session) -> PatientRead:
    latest = headline_session(db.scalars(select(AssessmentSession).where(AssessmentSession.patient_id == patient.id)))
    return PatientRead.model_validate(
        {
            **{column.name: getattr(patient, column.name) for column in Patient.__table__.columns},
            "latest_score": latest.total_balance_score if latest else None,
            "last_assessment_date": latest.created_at if latest else None,
            "status": latest.status if latest else "No sessions",
        }
    )


def previous_scores(session: AssessmentSession, db: Session) -> list[float]:
    """Earlier scores of the same patient under the same protocol, oldest first.

    Simulated (demo mode) sessions are only compared with each other, never with measured ones.
    """
    simulated = AssessmentSession.acquisition_mode == "demo"
    query = (
        select(AssessmentSession.total_balance_score)
        .where(
            AssessmentSession.patient_id == session.patient_id,
            AssessmentSession.test_type == session.test_type,
            AssessmentSession.visual_condition == session.visual_condition,
            AssessmentSession.total_balance_score.is_not(None),
            simulated if session.acquisition_mode == "demo" else ~simulated,
        )
        .order_by(AssessmentSession.created_at.asc())
    )
    if session.id is not None:
        query = query.where(AssessmentSession.id != session.id)
    return list(db.scalars(query))
