"""Record the demo cohort's API responses for the frontend's read-only offline mode.

Run from backend/:  python scripts/export_offline_snapshot.py
Writes frontend/src/offline/snapshot.json, and the recorded signals to snapshotSignals.json, which
is only loaded for a report or a sway graph. The frontend shifts every date so the snapshot always
ends on the day it is viewed.
"""

from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

os.environ["BALANCEREHAB_DATABASE_URL"] = "sqlite://"
os.environ["BALANCEREHAB_AUTO_SEED"] = "0"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.demo_data import seed_demo_data  # noqa: E402

OFFLINE_DIR = Path(__file__).resolve().parents[2] / "frontend" / "src" / "offline"
OUTPUT = OFFLINE_DIR / "snapshot.json"
SIGNALS_OUTPUT = OFFLINE_DIR / "snapshotSignals.json"
COLLECTION_ROUTES = [
    "/patients",
    "/sessions",
    "/reports",
    "/rehab-games",
    "/dashboard/kpis",
    "/dashboard/clinic-trend?weeks=12",
    "/dashboard/patient-status-distribution",
    "/dashboard/recent-assessments?limit=8",
]


def main() -> None:
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    session_factory = sessionmaker(bind=engine)
    generated_at = datetime.now(timezone.utc)
    with session_factory() as db:
        seed_demo_data(db, now=generated_at)

    def override_get_db():
        with session_factory() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        responses = {route: fetch(client, route) for route in COLLECTION_ROUTES}
        signals = {session["id"]: compact_signal(fetch(client, f"/sessions/{session['id']}/report-data")["session"]) for session in responses["/sessions"]}

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps({"generatedAt": generated_at.date().isoformat(), "responses": responses}, separators=(",", ":")))
    SIGNALS_OUTPUT.write_text(json.dumps(signals, separators=(",", ":")))
    print(f"Wrote {len(responses)} responses to {OUTPUT} ({OUTPUT.stat().st_size // 1024} KB)")


def compact_signal(session: dict) -> dict:
    """The samples behind the sway graphs, with the milliseconds between them: board tilt in 1/100 cm, or else the webcam's body centre in 1/10000 of the image."""
    if session["sensor_samples"]:
        samples, first, second, scale = session["sensor_samples"], "anterior_posterior_sway", "medial_lateral_sway", 100
        source = "board"
    else:
        samples, first, second, scale = session["posture_samples"], "body_center_x", "body_center_y", 10_000
        source = "webcam"
    samples = [sample for sample in samples if sample[first] is not None and sample[second] is not None]
    times = [sample["timestamp_ms"] for sample in samples]
    gaps = [time - previous for previous, time in zip([0, *times], times)]
    return {"source": source, "gaps": gaps, "values": [[round(sample[key] * scale) for sample in samples] for key in (first, second)]}


def fetch(client: TestClient, route: str):
    response = client.get(f"/api{route}")
    response.raise_for_status()
    return response.json()


if __name__ == "__main__":
    main()
