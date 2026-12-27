from app.database import get_db
from app.main import app
from app.services.demo_data import PROFILES, seed_demo_data


def test_dashboard_kpis_count_each_patient_once(client):
    db = next(app.dependency_overrides[get_db]())
    seed_demo_data(db)

    kpis = client.get("/api/dashboard/kpis").json()
    distribution = client.get("/api/dashboard/patient-status-distribution").json()

    assert kpis["total_patients"] == len(PROFILES)
    assert kpis["follow_up_queue"] <= kpis["total_patients"]
    assert kpis["follow_up_queue"] >= distribution["follow_up"] + distribution["declining"]
    assert 0 < kpis["visits_this_week"] <= kpis["total_patients"] * 7
    assert kpis["average_score"] is not None
    assert sum(distribution.values()) == len(PROFILES)


def test_fall_risk_training_on_demo_cohort(client, tmp_path, monkeypatch):
    from app.services import fall_risk_model

    monkeypatch.setattr(fall_risk_model, "MODEL_PATH", tmp_path / "model.joblib")
    fall_risk_model.reset_model_cache()
    db = next(app.dependency_overrides[get_db]())
    seed_demo_data(db)

    response = client.post("/api/ml/fall-risk/train")

    assert response.status_code == 200, response.text
    assert response.json()["sessions_used"] > 100
    fall_risk_model.reset_model_cache()


def test_fall_risk_training_without_data_is_a_client_error(client):
    response = client.post("/api/ml/fall-risk/train")
    assert response.status_code == 422


def test_assessments_this_week_counts_visits_not_trials(client):
    patient = client.post("/api/patients", json={"full_name": "Visit Count", "age": 50, "sex": "Female"}).json()
    for vision in ("eyes_open", "eyes_closed"):
        client.post(
            "/api/sessions",
            json={"patient_id": patient["id"], "acquisition_mode": "board", "test_type": "static", "support_ring": "installed", "visual_condition": vision, "total_balance_score": 70},
        )
    kpis = client.get("/api/dashboard/kpis").json()
    assert kpis["visits_this_week"] == 1
    assert kpis["visits_today"] == 1
