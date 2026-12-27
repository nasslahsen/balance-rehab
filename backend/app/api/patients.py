from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Patient
from app.schemas import PatientCreate, PatientRead, PatientUpdate
from app.services.patient_overview import patient_summary

router = APIRouter(prefix="/patients", tags=["patients"])


@router.get("", response_model=list[PatientRead])
def list_patients(
    q: str | None = Query(default=None, description="Search by patient name or patient code."),
    db: Session = Depends(get_db),
) -> list[PatientRead]:
    query = select(Patient).order_by(Patient.created_at.desc())
    if q:
        like = f"%{q.strip()}%"
        query = query.where((Patient.full_name.ilike(like)) | (Patient.patient_code.ilike(like)))
    patients = list(db.scalars(query))
    return [patient_summary(patient, db) for patient in patients]


@router.post("", response_model=PatientRead, status_code=201)
def create_patient(payload: PatientCreate, db: Session = Depends(get_db)) -> Patient:
    data = payload.model_dump()
    data["patient_code"] = data.get("patient_code") or next_patient_code(db)
    existing = db.scalar(select(Patient).where(Patient.patient_code == data["patient_code"]))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Patient code already exists")
    patient = Patient(**data)
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient_summary(patient, db)


@router.patch("/{patient_id}", response_model=PatientRead)
def update_patient(patient_id: int, payload: PatientUpdate, db: Session = Depends(get_db)) -> PatientRead:
    patient = find_patient(patient_id, db)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(patient, key, value)
    db.commit()
    db.refresh(patient)
    return patient_summary(patient, db)


@router.delete("/{patient_id}", status_code=204, response_class=Response)
def delete_patient(patient_id: int, db: Session = Depends(get_db)) -> None:
    patient = find_patient(patient_id, db)
    db.delete(patient)
    db.commit()


def find_patient(patient_id: int, db: Session) -> Patient:
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise HTTPException(status_code=404, detail="Patient not found")
    return patient


def next_patient_code(db: Session) -> str:
    codes = db.scalars(select(Patient.patient_code)).all()
    max_code = 1063
    for code in codes:
        if not code:
            continue
        prefix, _, suffix = code.partition("-")
        if prefix == "BR" and suffix.isdigit():
            max_code = max(max_code, int(suffix))
    return f"BR-{max_code + 1}"
