from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Session as AssessmentSession
from app.services.fall_risk_model import (
    InsufficientTrainingData,
    fall_risk_status,
    predict_fall_risk,
    train_fall_risk_model,
)

router = APIRouter(prefix="/ml/fall-risk", tags=["ml"])


@router.get("/status")
def get_status() -> dict:
    return fall_risk_status()


@router.post("/train")
def train(db: Session = Depends(get_db)) -> dict:
    sessions = list(db.scalars(select(AssessmentSession).where(AssessmentSession.total_balance_score.is_not(None))))
    try:
        return train_fall_risk_model(sessions)
    except InsufficientTrainingData as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/predict/{session_id}")
def predict(session_id: int, db: Session = Depends(get_db)) -> dict:
    session = db.get(AssessmentSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    prediction = predict_fall_risk(session)
    if prediction is None:
        raise HTTPException(status_code=409, detail="No trained model, or the session lacks board indicators.")
    return prediction
