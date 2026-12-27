from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import HealthResponse
from app.services.serial_acquisition import serial_service

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    try:
        db.execute(text("SELECT 1"))
        database = "active"
    except SQLAlchemyError:
        database = "unavailable"
    esp32_connected = serial_service.status()["connected"]
    return HealthResponse(
        status="ok" if database == "active" else "degraded",
        database=database,
        esp32="connected" if esp32_connected else "not_connected",
    )
