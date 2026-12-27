from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Patient, PostureSample, SensorSample
from app.models import Session as AssessmentSession
from app.schemas import SessionCreate, SessionRead, SessionReportData, SessionSummaryRead
from app.services.board_metrics import BOARD_METRIC_FIELDS, compute_board_metrics, normalize_board_samples
from app.services.clinical_status import classify_session, composite_score
from app.services.patient_overview import patient_summary, previous_scores
from app.services.posture_metrics import compute_posture_metrics

router = APIRouter(prefix="/sessions", tags=["sessions"])

BOARD_MODES = {"board", "combined", "demo"}
POSTURE_MODES = {"webcam", "combined", "demo"}


@router.get("", response_model=list[SessionSummaryRead])
def list_sessions(patient_id: int | None = Query(default=None), db: Session = Depends(get_db)) -> list[AssessmentSession]:
    query = select(AssessmentSession).order_by(AssessmentSession.created_at.desc())
    if patient_id is not None:
        query = query.where(AssessmentSession.patient_id == patient_id)
    return list(db.scalars(query))


@router.post("", response_model=SessionRead, status_code=201)
def create_session(payload: SessionCreate, db: Session = Depends(get_db)) -> AssessmentSession:
    if db.get(Patient, payload.patient_id) is None:
        raise HTTPException(status_code=404, detail="Patient not found")

    data = payload.model_dump(exclude={"sensor_samples", "posture_samples"})
    mode = data["acquisition_mode"]
    if mode == "webcam" and (payload.sensor_samples or any(data[field] is not None for field in BOARD_METRIC_FIELDS)):
        raise HTTPException(status_code=422, detail="Webcam-only sessions cannot include board metrics or sensor samples.")

    sensor_samples = [SensorSample(**sensor_sample_data(sample)) for sample in payload.sensor_samples] if mode in BOARD_MODES else []
    posture_samples = [PostureSample(**sample.model_dump()) for sample in payload.posture_samples]

    posture = compute_posture_metrics(posture_samples)
    if mode in POSTURE_MODES:
        fill_missing(data, {key: value for key, value in posture.items() if key not in {"sample_count", "tracking_quality"}})
    if sensor_samples:
        fill_missing(data, compute_board_metrics(sensor_samples))
    if data["total_balance_score"] is None:
        data["total_balance_score"] = composite_score(data["board_stability_score"], data["posture_stability_score"])

    data["is_demo"] = mode == "demo"
    data["sample_count"] = posture["sample_count"]
    data["tracking_quality"] = posture["tracking_quality"]
    if mode == "demo":
        data["session_status"] = "demo"
    elif mode == "webcam" and (not posture_samples or posture["tracking_quality"] < 0.15):
        data["session_status"] = "incomplete"
        data["total_balance_score"] = None
        data["posture_stability_score"] = None
    else:
        data["session_status"] = "complete"
    session = AssessmentSession(**data)
    if session.status is None:
        session.status = classify_session(session.total_balance_score, previous_scores(session, db))
    session.sensor_samples = sensor_samples
    session.posture_samples = posture_samples
    db.add(session)
    db.commit()
    return load_session(session.id, db)


@router.get("/{session_id}/report-data", response_model=SessionReportData)
def get_session_report_data(session_id: int, db: Session = Depends(get_db)) -> SessionReportData:
    session = load_session(session_id, db)
    return SessionReportData(patient=patient_summary(session.patient, db), session=session)


def load_session(session_id: int, db: Session) -> AssessmentSession:
    query = (
        select(AssessmentSession)
        .where(AssessmentSession.id == session_id)
        .options(selectinload(AssessmentSession.sensor_samples), selectinload(AssessmentSession.posture_samples))
    )
    session = db.scalars(query).first()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


def fill_missing(data: dict, computed: dict) -> None:
    for field, value in computed.items():
        if data.get(field) is None:
            data[field] = value


def sensor_sample_data(sample) -> dict:
    data = sample.model_dump()
    normalized = normalize_board_samples([sample])
    if normalized:
        fill_missing(
            data,
            {
                "anterior_posterior_sway": normalized[0].anterior_posterior_sway,
                "medial_lateral_sway": normalized[0].medial_lateral_sway,
                "stability_score": normalized[0].stability_score,
            },
        )
    return data
