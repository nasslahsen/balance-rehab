"""Random Forest pipeline that learns an instability flag from raw sway and posture indicators.

There is no clinical fall outcome in this project, so the training label is heuristic:
`elevated_risk = total_balance_score < 65`. The score is excluded from the features, but it
is itself computed from them, so the model can only rediscover that rule. Held-out accuracy
would therefore measure nothing and is not reported. The pipeline (feature extraction,
training, persistence, inference) is what is demonstrated; retraining it on
clinician-confirmed labels requires no code change.
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from threading import Lock

import joblib

from app.models import Session as AssessmentSession
from app.services.clinical_status import FOLLOW_UP_BELOW

MODEL_PATH = Path(__file__).resolve().parents[2] / "data" / "fall_risk_model.joblib"
RISK_SCORE_THRESHOLD = FOLLOW_UP_BELOW
MIN_TRAINING_SESSIONS = 40
MIN_SESSIONS_PER_CLASS = 5

FEATURE_COLUMNS = [
    "mean_sway_ap",
    "mean_sway_ml",
    "max_sway_ap",
    "max_sway_ml",
    "mean_resultant_sway",
    "max_resultant_sway",
    "rms_sway",
    "path_length",
    "sway_velocity",
    "instability_events",
    "trunk_deviation",
    "shoulder_asymmetry",
    "hip_asymmetry",
    "body_center_deviation",
]

_lock = Lock()
_cache: dict | None = None


class InsufficientTrainingData(ValueError):
    pass


def session_features(session: AssessmentSession) -> list[float] | None:
    """Feature vector, or None when any indicator is missing (e.g. webcam-only sessions)."""
    values = [getattr(session, column) for column in FEATURE_COLUMNS]
    if any(value is None for value in values):
        return None
    return [float(value) for value in values]


def build_dataset(sessions: list[AssessmentSession]) -> tuple[list[list[float]], list[int]]:
    features: list[list[float]] = []
    labels: list[int] = []
    for session in sessions:
        row = session_features(session)
        if row is None or session.total_balance_score is None:
            continue
        features.append(row)
        labels.append(int(session.total_balance_score < RISK_SCORE_THRESHOLD))
    return features, labels


def train_fall_risk_model(sessions: list[AssessmentSession]) -> dict:
    from sklearn.ensemble import RandomForestClassifier

    features, labels = build_dataset(sessions)
    positives = sum(labels)
    if len(features) < MIN_TRAINING_SESSIONS or min(positives, len(labels) - positives) < MIN_SESSIONS_PER_CLASS:
        raise InsufficientTrainingData(
            f"Training needs {MIN_TRAINING_SESSIONS} sessions with board and posture indicators, including "
            f"{MIN_SESSIONS_PER_CLASS} on each side of the threshold; found {len(features)} "
            f"({positives} below {RISK_SCORE_THRESHOLD:g})."
        )

    model = RandomForestClassifier(n_estimators=200, min_samples_leaf=2, class_weight="balanced", random_state=42)
    model.fit(features, labels)
    importances = sorted(zip(FEATURE_COLUMNS, model.feature_importances_), key=lambda item: item[1], reverse=True)
    summary = {
        "trained": True,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "model": "RandomForestClassifier(n_estimators=200)",
        "sessions_used": len(features),
        "sessions_excluded": len(sessions) - len(features),
        "positive_rate": round(positives / len(labels), 3),
        "label_threshold": RISK_SCORE_THRESHOLD,
        "feature_importances": [{"feature": name, "importance": round(float(value), 4)} for name, value in importances],
    }

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    global _cache
    with _lock:
        _cache = {"model": model, "summary": summary}
        joblib.dump(_cache, MODEL_PATH)
    return summary


def fall_risk_status() -> dict:
    stored = _load()
    return stored["summary"] if stored else {"trained": False}


def predict_fall_risk(session: AssessmentSession) -> dict | None:
    stored = _load()
    row = session_features(session)
    if stored is None or row is None:
        return None
    probability = float(stored["model"].predict_proba([row])[0][1])
    return {
        "session_id": session.id,
        "elevated_risk": probability >= 0.5,
        "probability": round(probability, 3),
        "model_trained_at": stored["summary"]["trained_at"],
    }


def reset_model_cache() -> None:
    global _cache
    with _lock:
        _cache = None


def _load() -> dict | None:
    global _cache
    with _lock:
        if _cache is None and MODEL_PATH.exists():
            try:
                _cache = joblib.load(MODEL_PATH)
            except Exception:
                _cache = None
        return _cache
