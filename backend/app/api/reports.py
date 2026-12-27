from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Report
from app.models import Session as AssessmentSession
from app.schemas import ReportCreate, ReportRead

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("", response_model=list[ReportRead])
def list_reports(patient_id: int | None = Query(default=None), db: Session = Depends(get_db)) -> list[Report]:
    query = select(Report).order_by(Report.generated_at.desc())
    if patient_id is not None:
        query = query.where(Report.patient_id == patient_id)
    return list(db.scalars(query))


@router.post("", response_model=ReportRead, status_code=201)
def create_report(payload: ReportCreate, db: Session = Depends(get_db)) -> Report:
    session = db.get(AssessmentSession, payload.session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    report = Report(
        report_id=next_report_id(db),
        patient_id=session.patient_id,
        session_id=session.id,
        language=payload.language,
        acquisition_mode=session.acquisition_mode,
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return report


def next_report_id(db: Session) -> str:
    """Sequential identifiers (R-2601, R-2602, ...), continuing after the highest one in use."""
    highest = 2600
    for report_id in db.scalars(select(Report.report_id)):
        prefix, _, number = report_id.partition("-")
        if prefix == "R" and number.isdigit():
            highest = max(highest, int(number))
    return f"R-{highest + 1}"
