"""FastAPI integration tests covering health, database, predictions, alerts, and replay."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from backend.app.core.config import settings
from backend.app.main import app


def test_api_health_and_metadata_endpoints() -> None:
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        body = r.json()
        assert body["status"] == "ok"
        assert body["database_ok"] is True

        r_dash = client.get("/api/dashboard/summary")
        assert r_dash.status_code == 200
        assert r_dash.json()["total_equipment"] >= 2

        r_ds = client.get("/api/datasets")
        assert r_ds.status_code == 200
        assert len(r_ds.json()["datasets"]) >= 2

        r_eq = client.get("/api/equipment")
        assert r_eq.status_code == 200
        assert len(r_eq.json()) >= 2

        r_404 = client.get("/api/equipment/NON_EXISTENT")
        assert r_404.status_code == 404


def test_fault_prediction_and_alerts_flow() -> None:
    if not (settings.data_raw_dir / "cwru" / "105.mat").exists():
        pytest.skip("CWRU dataset file 105.mat is not available")

    with TestClient(app) as client:
        health = client.get("/api/health").json()
        if not health["cwru_model_loaded"]:
            return

        r_pred = client.post(
            "/api/predictions/fault",
            json={"equipment_id": "CWRU-DE-RIG", "file_id": "105", "window_index": 0},
        )
        assert r_pred.status_code == 200
        pred = r_pred.json()
        assert pred["predicted_class"] in {"Normal", "Inner Race", "Outer Race", "Ball"}
        assert len(pred["top_contributing_features"]) > 0

        r_metrics = client.get("/api/models/metrics")
        assert r_metrics.status_code == 200
        assert r_metrics.json()["cwru_classification"] is not None

        r_alerts = client.get("/api/alerts")
        assert r_alerts.status_code == 200


def test_historical_replay_lifecycle() -> None:
    if not (settings.data_processed_dir / "ims_2nd_test_features.csv").exists():
        pytest.skip("IMS processed dataset is not available")

    with TestClient(app) as client:
        health = client.get("/api/health").json()
        if not health["ims_model_loaded"]:
            return

        r_start = client.post(
            "/api/replay/start",
            json={"equipment_id": "IMS-2ND-B1", "start_index": 0, "speed_ms": 300},
        )
        assert r_start.status_code == 200
        sid = r_start.json()["session_id"]

        r_next = client.get(f"/api/replay/{sid}/next")
        assert r_next.status_code == 200
        assert r_next.json()["label"] == "Historical Data Replay – Simulated Streaming"
        assert "anomaly_score" in r_next.json()

        assert client.post(f"/api/replay/{sid}/pause").json()["status"] == "PAUSED"
        assert client.post(f"/api/replay/{sid}/resume").json()["status"] == "RUNNING"
        assert client.post(f"/api/replay/{sid}/stop").json()["status"] == "STOPPED"
