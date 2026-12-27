from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.types import TypeDecorator
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


class UTCDateTime(TypeDecorator):
    """Stores UTC timestamps and always returns timezone-aware values (SQLite drops the offset)."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
        return value

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=timezone.utc) if value is not None else None


class Patient(Base):
    __tablename__ = "patients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(160), index=True)
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sex: Mapped[str | None] = mapped_column(String(32), nullable=True)
    height_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    weight_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    dominant_side: Mapped[str | None] = mapped_column(String(32), nullable=True)
    pathology: Mapped[str | None] = mapped_column(String(240), nullable=True)
    clinical_goal: Mapped[str | None] = mapped_column(String(240), nullable=True)
    clinical_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now, onupdate=_now)

    sessions: Mapped[list["Session"]] = relationship(back_populates="patient", cascade="all, delete-orphan")
    rehab_sessions: Mapped[list["RehabGameSession"]] = relationship(back_populates="patient", cascade="all, delete-orphan")


class Session(Base):
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), index=True)
    acquisition_mode: Mapped[str] = mapped_column(String(16), default="demo")
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    test_type: Mapped[str] = mapped_column(String(16))
    support_ring: Mapped[str] = mapped_column(String(16))
    visual_condition: Mapped[str] = mapped_column(String(32))
    duration_seconds: Mapped[int] = mapped_column(Integer, default=30)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    total_balance_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    board_stability_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    posture_stability_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_sway_ap: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_sway_ml: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_sway_ap: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_sway_ml: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_resultant_sway: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_resultant_sway: Mapped[float | None] = mapped_column(Float, nullable=True)
    rms_sway: Mapped[float | None] = mapped_column(Float, nullable=True)
    path_length: Mapped[float | None] = mapped_column(Float, nullable=True)
    sensor_quality: Mapped[float | None] = mapped_column(Float, nullable=True)
    sway_velocity: Mapped[float | None] = mapped_column(Float, nullable=True)
    ellipse_area_95: Mapped[float | None] = mapped_column(Float, nullable=True)
    instability_events: Mapped[int | None] = mapped_column(Integer, nullable=True)
    trunk_deviation: Mapped[float | None] = mapped_column(Float, nullable=True)
    shoulder_asymmetry: Mapped[float | None] = mapped_column(Float, nullable=True)
    hip_asymmetry: Mapped[float | None] = mapped_column(Float, nullable=True)
    body_center_deviation: Mapped[float | None] = mapped_column(Float, nullable=True)
    sample_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    tracking_quality: Mapped[float | None] = mapped_column(Float, nullable=True)
    session_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    clinician_impression: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now, onupdate=_now)

    patient: Mapped["Patient"] = relationship(back_populates="sessions")
    sensor_samples: Mapped[list["SensorSample"]] = relationship(back_populates="session", cascade="all, delete-orphan")
    posture_samples: Mapped[list["PostureSample"]] = relationship(back_populates="session", cascade="all, delete-orphan")
    reports: Mapped[list["Report"]] = relationship(back_populates="session", cascade="all, delete-orphan")


class SensorSample(Base):
    __tablename__ = "sensor_samples"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("sessions.id"), index=True)
    timestamp_ms: Mapped[int] = mapped_column(Integer)
    front_left: Mapped[float | None] = mapped_column(Float, nullable=True)
    front_right: Mapped[float | None] = mapped_column(Float, nullable=True)
    rear_left: Mapped[float | None] = mapped_column(Float, nullable=True)
    rear_right: Mapped[float | None] = mapped_column(Float, nullable=True)
    anterior_posterior_sway: Mapped[float | None] = mapped_column(Float, nullable=True)
    medial_lateral_sway: Mapped[float | None] = mapped_column(Float, nullable=True)
    stability_score: Mapped[float | None] = mapped_column(Float, nullable=True)

    session: Mapped["Session"] = relationship(back_populates="sensor_samples")


class PostureSample(Base):
    __tablename__ = "posture_samples"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("sessions.id"), index=True)
    timestamp_ms: Mapped[int] = mapped_column(Integer)
    trunk_inclination: Mapped[float | None] = mapped_column(Float, nullable=True)
    shoulder_asymmetry: Mapped[float | None] = mapped_column(Float, nullable=True)
    hip_asymmetry: Mapped[float | None] = mapped_column(Float, nullable=True)
    body_center_deviation: Mapped[float | None] = mapped_column(Float, nullable=True)
    posture_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    stability_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    body_center_x: Mapped[float | None] = mapped_column(Float, nullable=True)
    body_center_y: Mapped[float | None] = mapped_column(Float, nullable=True)
    shoulder_center_x: Mapped[float | None] = mapped_column(Float, nullable=True)
    shoulder_center_y: Mapped[float | None] = mapped_column(Float, nullable=True)
    hip_center_x: Mapped[float | None] = mapped_column(Float, nullable=True)
    hip_center_y: Mapped[float | None] = mapped_column(Float, nullable=True)
    head_center_x: Mapped[float | None] = mapped_column(Float, nullable=True)
    head_center_y: Mapped[float | None] = mapped_column(Float, nullable=True)
    estimated_body_sway: Mapped[float | None] = mapped_column(Float, nullable=True)
    hand_arm_compensation: Mapped[float | None] = mapped_column(Float, nullable=True)
    raw_landmarks_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    session: Mapped["Session"] = relationship(back_populates="posture_samples")


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("sessions.id"), index=True)
    report_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), index=True)
    language: Mapped[str] = mapped_column(String(8), default="en")
    acquisition_mode: Mapped[str] = mapped_column(String(16), default="demo")
    generated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now)

    session: Mapped["Session"] = relationship(back_populates="reports")


class RehabGameSession(Base):
    __tablename__ = "rehab_game_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), index=True)
    game_type: Mapped[str] = mapped_column(String(64))
    difficulty: Mapped[str] = mapped_column(String(32), default="medium")
    duration_seconds: Mapped[int] = mapped_column(Integer, default=60)
    acquisition_mode: Mapped[str] = mapped_column(String(16), default="webcam")
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    accuracy: Mapped[float | None] = mapped_column(Float, nullable=True)
    stability: Mapped[float | None] = mapped_column(Float, nullable=True)
    smoothness: Mapped[float | None] = mapped_column(Float, nullable=True)
    reaction_time_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    success_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    tracking_quality: Mapped[float | None] = mapped_column(Float, nullable=True)
    exits: Mapped[int | None] = mapped_column(Integer, nullable=True)
    targets_hit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    targets_missed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    samples_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now)

    patient: Mapped["Patient"] = relationship(back_populates="rehab_sessions")
