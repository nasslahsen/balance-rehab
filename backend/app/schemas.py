from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

AcquisitionMode = Literal["webcam", "demo", "board", "combined"]
TestType = Literal["static", "dynamic"]
SupportRing = Literal["installed", "removed"]
VisualCondition = Literal["eyes_open", "eyes_closed"]
SessionStatus = Literal["Stable", "Improving", "Follow-up", "Declining"]


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    database: Literal["active", "unavailable"]
    esp32: Literal["connected", "not_connected"]


class PatientBase(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    patient_code: str | None = Field(default=None, min_length=1, max_length=32)
    full_name: str = Field(min_length=1, max_length=160)
    age: int | None = Field(default=None, ge=0, le=120)
    sex: str | None = None
    height_cm: float | None = Field(default=None, gt=0, le=260)
    weight_kg: float | None = Field(default=None, gt=0, le=350)
    dominant_side: str | None = None
    pathology: str | None = None
    clinical_goal: str | None = None
    clinical_notes: str | None = None


class PatientCreate(PatientBase):
    pass


class PatientUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str | None = Field(default=None, min_length=1, max_length=160)
    age: int | None = Field(default=None, ge=0, le=120)
    sex: str | None = None
    height_cm: float | None = Field(default=None, gt=0, le=260)
    weight_kg: float | None = Field(default=None, gt=0, le=350)
    dominant_side: str | None = None
    pathology: str | None = None
    clinical_goal: str | None = None
    clinical_notes: str | None = None


class PatientRead(PatientBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_code: str
    is_demo: bool = False
    latest_score: float | None = None
    last_assessment_date: datetime | None = None
    status: str | None = None
    created_at: datetime
    updated_at: datetime


class SensorSampleBase(BaseModel):
    timestamp_ms: int = Field(ge=0)
    front_left: float | None = None
    front_right: float | None = None
    rear_left: float | None = None
    rear_right: float | None = None
    anterior_posterior_sway: float | None = None
    medial_lateral_sway: float | None = None
    stability_score: float | None = None


class SensorSampleRead(SensorSampleBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: int


class PostureSampleBase(BaseModel):
    timestamp_ms: int = Field(ge=0)
    trunk_inclination: float | None = Field(default=None, ge=0)
    shoulder_asymmetry: float | None = Field(default=None, ge=0)
    hip_asymmetry: float | None = Field(default=None, ge=0)
    body_center_deviation: float | None = Field(default=None, ge=0)
    posture_score: float | None = Field(default=None, ge=0, le=100)
    stability_score: float | None = Field(default=None, ge=0, le=100)
    body_center_x: float | None = None
    body_center_y: float | None = None
    shoulder_center_x: float | None = None
    shoulder_center_y: float | None = None
    hip_center_x: float | None = None
    hip_center_y: float | None = None
    head_center_x: float | None = None
    head_center_y: float | None = None
    estimated_body_sway: float | None = Field(default=None, ge=0)
    hand_arm_compensation: float | None = Field(default=None, ge=0)
    raw_landmarks_json: str | None = None


class PostureSampleRead(PostureSampleBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: int


class SessionBase(BaseModel):
    patient_id: int
    acquisition_mode: AcquisitionMode = "webcam"
    is_demo: bool = False
    test_type: TestType
    support_ring: SupportRing
    visual_condition: VisualCondition
    duration_seconds: int = Field(default=30, gt=0, le=600)
    notes: str | None = None
    status: SessionStatus | None = None
    total_balance_score: float | None = Field(default=None, ge=0, le=100)
    board_stability_score: float | None = Field(default=None, ge=0, le=100)
    posture_stability_score: float | None = Field(default=None, ge=0, le=100)
    mean_sway_ap: float | None = Field(default=None, ge=0)
    mean_sway_ml: float | None = Field(default=None, ge=0)
    max_sway_ap: float | None = Field(default=None, ge=0)
    max_sway_ml: float | None = Field(default=None, ge=0)
    mean_resultant_sway: float | None = Field(default=None, ge=0)
    max_resultant_sway: float | None = Field(default=None, ge=0)
    rms_sway: float | None = Field(default=None, ge=0)
    path_length: float | None = Field(default=None, ge=0)
    sensor_quality: float | None = Field(default=None, ge=0, le=100)
    sway_velocity: float | None = Field(default=None, ge=0)
    ellipse_area_95: float | None = Field(default=None, ge=0)
    instability_events: int | None = Field(default=None, ge=0)
    trunk_deviation: float | None = Field(default=None, ge=0)
    shoulder_asymmetry: float | None = Field(default=None, ge=0)
    hip_asymmetry: float | None = Field(default=None, ge=0)
    body_center_deviation: float | None = Field(default=None, ge=0)
    clinician_impression: str | None = None


class SessionCreate(SessionBase):
    model_config = ConfigDict(str_strip_whitespace=True)

    sensor_samples: list[SensorSampleBase] = Field(default_factory=list)
    posture_samples: list[PostureSampleBase] = Field(default_factory=list)


class SessionSummaryRead(SessionBase):
    """A session without its raw samples, for list views."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    sample_count: int | None = None
    tracking_quality: float | None = None
    session_status: str | None = None
    created_at: datetime
    updated_at: datetime


class SessionRead(SessionSummaryRead):
    sensor_samples: list[SensorSampleRead] = Field(default_factory=list)
    posture_samples: list[PostureSampleRead] = Field(default_factory=list)


class SessionReportData(BaseModel):
    patient: PatientRead
    session: SessionRead


class ReportCreate(BaseModel):
    session_id: int
    language: Literal["en", "fr"] = "en"


class ReportRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    report_id: str
    patient_id: int
    session_id: int
    language: Literal["en", "fr"]
    acquisition_mode: AcquisitionMode
    generated_at: datetime


class RehabGameSessionCreate(BaseModel):
    patient_id: int
    game_type: str
    difficulty: str = "medium"
    duration_seconds: int = 60
    acquisition_mode: str = "webcam"
    score: float | None = None
    accuracy: float | None = None
    stability: float | None = None
    smoothness: float | None = None
    reaction_time_ms: float | None = None
    success_rate: float | None = None
    tracking_quality: float | None = None
    exits: int | None = None
    targets_hit: int | None = None
    targets_missed: int | None = None
    samples_json: str | None = None


class RehabGameSessionRead(RehabGameSessionCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
