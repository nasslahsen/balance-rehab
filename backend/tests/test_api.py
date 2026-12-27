def create_patient(client, **overrides):
    payload = {
        "full_name": "Test Patient",
        "age": 42,
        "sex": "Female",
        "height_cm": 168,
        "weight_kg": 64,
        **overrides,
    }
    response = client.post("/api/patients", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_health_check(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "active", "esp32": "not_connected"}


def test_health_reports_degraded_database(client):
    from sqlalchemy.exc import SQLAlchemyError

    from app.database import get_db
    from app.main import app

    class BrokenSession:
        def execute(self, statement):
            raise SQLAlchemyError("database is offline")

    app.dependency_overrides[get_db] = lambda: BrokenSession()
    response = client.get("/api/health")

    assert response.json()["status"] == "degraded"
    assert response.json()["database"] == "unavailable"


def test_create_patient_generates_code_and_rejects_duplicate(client):
    patient = create_patient(client, patient_code="BR-2000")

    assert patient["patient_code"] == "BR-2000"

    duplicate = client.post(
        "/api/patients",
        json={"patient_code": "BR-2000", "full_name": "Duplicate Patient"},
    )

    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "Patient code already exists"


def test_patient_validation_rejects_impossible_values(client):
    response = client.post(
        "/api/patients",
        json={"full_name": "Invalid Patient", "age": -1, "height_cm": 0, "weight_kg": -5},
    )

    assert response.status_code == 422


def test_patient_validation_rejects_blank_name_after_trimming(client):
    response = client.post(
        "/api/patients",
        json={"full_name": "   "},
    )

    assert response.status_code == 422


def test_patient_strings_are_trimmed(client):
    patient = create_patient(client, patient_code=" BR-2001 ", full_name="  Trimmed Patient  ")

    assert patient["patient_code"] == "BR-2001"
    assert patient["full_name"] == "Trimmed Patient"


def test_webcam_session_computes_posture_metrics(client):
    patient = create_patient(client)
    response = client.post(
        "/api/sessions",
        json={
            "patient_id": patient["id"],
            "acquisition_mode": "webcam",
            "test_type": "static",
            "support_ring": "installed",
            "visual_condition": "eyes_open",
            "duration_seconds": 30,
            "posture_samples": [
                {
                    "timestamp_ms": 0,
                    "trunk_inclination": 4,
                    "shoulder_asymmetry": 2,
                    "hip_asymmetry": 3,
                    "body_center_deviation": 5,
                    "posture_score": 80,
                },
                {
                    "timestamp_ms": 1000,
                    "trunk_inclination": 6,
                    "shoulder_asymmetry": 4,
                    "hip_asymmetry": 5,
                    "body_center_deviation": 7,
                    "posture_score": 90,
                },
            ],
        },
    )

    assert response.status_code == 201, response.text
    session = response.json()
    assert session["is_demo"] is False
    assert session["total_balance_score"] == 85
    assert session["posture_stability_score"] == 85
    assert session["trunk_deviation"] == 5
    assert session["status"] == "Stable"
    assert session["tracking_quality"] == 1.0


def test_webcam_session_rejects_board_samples(client):
    patient = create_patient(client)
    response = client.post(
        "/api/sessions",
        json={
            "patient_id": patient["id"],
            "acquisition_mode": "webcam",
            "test_type": "static",
            "support_ring": "installed",
            "visual_condition": "eyes_open",
            "sensor_samples": [
                {
                    "timestamp_ms": 0,
                    "front_left": 20,
                    "front_right": 20,
                    "rear_left": 20,
                    "rear_right": 20,
                }
            ],
        },
    )

    assert response.status_code == 422
    assert "Webcam-only sessions" in response.json()["detail"]


def test_board_session_computes_metrics_and_records_report(client):
    patient = create_patient(client)
    session_response = client.post(
        "/api/sessions",
        json={
            "patient_id": patient["id"],
            "acquisition_mode": "board",
            "test_type": "dynamic",
            "support_ring": "removed",
            "visual_condition": "eyes_closed",
            "duration_seconds": 30,
            "sensor_samples": [
                {
                    "timestamp_ms": 0,
                    "front_left": 30,
                    "front_right": 30,
                    "rear_left": 20,
                    "rear_right": 20,
                },
                {
                    "timestamp_ms": 1000,
                    "front_left": 20,
                    "front_right": 30,
                    "rear_left": 25,
                    "rear_right": 25,
                },
            ],
        },
    )
    assert session_response.status_code == 201, session_response.text
    session = session_response.json()

    assert session["is_demo"] is False
    assert session["board_stability_score"] is not None
    assert session["total_balance_score"] == session["board_stability_score"]
    assert session["mean_sway_ap"] is not None
    assert session["sway_velocity"] is not None

    report_response = client.post(
        "/api/reports",
        json={"session_id": session["id"], "language": "en"},
    )
    assert report_response.status_code == 201, report_response.text
    report = report_response.json()
    assert report["patient_id"] == patient["id"]
    assert report["acquisition_mode"] == "board"
    assert client.get("/api/reports", params={"patient_id": patient["id"]}).json()[0]["id"] == report["id"]


def test_session_validation_rejects_bad_ranges(client):
    patient = create_patient(client)
    response = client.post(
        "/api/sessions",
        json={
            "patient_id": patient["id"],
            "acquisition_mode": "webcam",
            "test_type": "static",
            "support_ring": "installed",
            "visual_condition": "eyes_open",
            "duration_seconds": 0,
            "total_balance_score": 101,
            "posture_samples": [{"timestamp_ms": -1, "posture_score": 80}],
        },
    )

    assert response.status_code == 422


def test_minimal_sessions_get_independent_empty_collections(client):
    patient = create_patient(client)

    first = client.post(
        "/api/sessions",
        json={
            "patient_id": patient["id"],
            "acquisition_mode": "webcam",
            "test_type": "static",
            "support_ring": "installed",
            "visual_condition": "eyes_open",
        },
    )
    second = client.post(
        "/api/sessions",
        json={
            "patient_id": patient["id"],
            "acquisition_mode": "webcam",
            "test_type": "dynamic",
            "support_ring": "removed",
            "visual_condition": "eyes_closed",
        },
    )

    assert first.status_code == 201, first.text
    assert second.status_code == 201, second.text
    assert first.json()["sensor_samples"] == []
    assert first.json()["posture_samples"] == []
    assert second.json()["sensor_samples"] == []
    assert second.json()["posture_samples"] == []


def test_eyes_closed_trial_does_not_become_the_patients_headline_score(client):
    patient = create_patient(client)
    for visual_condition, score in (("eyes_open", 80.0), ("eyes_closed", 58.0)):
        response = client.post(
            "/api/sessions",
            json={
                "patient_id": patient["id"],
                "acquisition_mode": "board",
                "test_type": "static",
                "support_ring": "installed",
                "visual_condition": visual_condition,
                "total_balance_score": score,
            },
        )
        assert response.status_code == 201, response.text

    summary = patient_from_list(client, patient["id"])
    assert summary["latest_score"] == 80.0
    assert summary["status"] == "Stable"
    assert client.get("/api/dashboard/kpis").json()["average_score"] == 80.0


def test_reports_get_distinct_sequential_ids(client):
    patient = create_patient(client)
    session = client.post(
        "/api/sessions",
        json={"patient_id": patient["id"], "acquisition_mode": "board", "test_type": "static", "support_ring": "installed", "visual_condition": "eyes_open", "total_balance_score": 70},
    ).json()
    ids = [client.post("/api/reports", json={"session_id": session["id"], "language": "fr"}).json()["report_id"] for _ in range(3)]
    assert ids == ["R-2601", "R-2602", "R-2603"]


def test_simulated_assessments_never_describe_the_patient(client):
    patient = create_patient(client)

    def record(mode, score):
        response = client.post(
            "/api/sessions",
            json={"patient_id": patient["id"], "acquisition_mode": mode, "test_type": "static", "support_ring": "installed", "visual_condition": "eyes_open", "total_balance_score": score},
        )
        assert response.status_code == 201, response.text
        return response.json()

    record("board", 62.0)
    simulated = record("demo", 96.0)
    measured = record("board", 63.0)

    summary = patient_from_list(client, patient["id"])
    assert summary["latest_score"] == 63.0
    # The measured trial is compared with the earlier measured one only (62), not with the simulated 96.
    assert measured["status"] == "Follow-up"
    assert simulated["status"] == "Stable"
    assert client.get("/api/dashboard/kpis").json()["average_score"] == 62.5
    assert all(row["balance_score"] != 96.0 for row in client.get("/api/dashboard/recent-assessments").json())


def patient_from_list(client, patient_id):
    return next(row for row in client.get("/api/patients").json() if row["id"] == patient_id)
