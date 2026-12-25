"""Seed SQLite metadata strictly from real downloaded datasets and trained artifacts.

Never fabricates synthetic equipment, fake predictions, or placeholder metrics.
"""

from __future__ import annotations

import json
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.entities import DatasetMetadata, Equipment, ModelVersion
from backend.app.services.ml_service import (
    get_cwru_recordings_catalog,
    load_ims_processed_history,
    model_registry,
)


def sync_metadata_to_db(db: Session) -> None:
    """Upsert dataset, equipment, and trained model metadata into SQLite."""
    cwru_catalog = get_cwru_recordings_catalog()
    ims_df = load_ims_processed_history()
    ims_raw_exists = (settings.data_raw_dir / "ims").exists()

    # 1. Dataset metadata
    cwru_ds = DatasetMetadata(
        id="CWRU_12K_DE",
        name="CWRU Bearing Data Center (12 kHz Drive-End)",
        source_url="https://engineering.case.edu/bearingdatacenter/download-data-file",
        recording_count=len(cwru_catalog),
        sampling_rate_hz=12000,
        status="AVAILABLE" if cwru_catalog else "NOT_DOWNLOADED",
        notes="Normal baseline (48 kHz downsampled to 12 kHz) and Inner/Outer/Ball faults (12 kHz).",
    )
    ims_ds = DatasetMetadata(
        id="NASA_IMS_2ND_TEST",
        name="NASA IMS Bearing Dataset (Test Set 2)",
        source_url="https://data.nasa.gov/dataset/ims-bearings",
        recording_count=int(len(ims_df)) if ims_df is not None else 0,
        sampling_rate_hz=20480,
        status="PROCESSED" if ims_df is not None else ("DOWNLOADED" if ims_raw_exists else "NOT_DOWNLOADED"),
        notes="Run-to-failure bearing vibration snapshots (20.48 kHz, 1s snapshots every 10 min).",
    )
    db.merge(cwru_ds)
    db.merge(ims_ds)

    # 2. Equipment assets mapped to real datasets
    ims_latest_anom = float(ims_df["anomaly_score"].iloc[-1]) if ims_df is not None and not ims_df.empty else None
    ims_latest_rdi = float(ims_df["relative_degradation_index"].iloc[-1]) if ims_df is not None and not ims_df.empty else None
    ims_status = "UNKNOWN"
    if ims_latest_rdi is not None:
        ims_status = "CRITICAL" if ims_latest_rdi >= 55 else ("WARNING" if ims_latest_rdi >= 25 else "HEALTHY")

    eq_ims = db.get(Equipment, "IMS-2ND-B1")
    if eq_ims is None:
        eq_ims = Equipment(
            id="IMS-2ND-B1",
            name="Rexnord ZA-2115 Bearing #1 (IMS Test 2)",
            asset_type="Double-Row Roller Bearing",
            location="NASA IMS Run-to-Failure Test Rig",
            dataset_source="NASA_IMS_2ND_TEST",
            sampling_rate_hz=20480,
            status=ims_status,
            latest_anomaly_score=round(ims_latest_anom, 4) if ims_latest_anom is not None else None,
            latest_rdi=round(ims_latest_rdi, 2) if ims_latest_rdi is not None else None,
        )
        db.add(eq_ims)
    elif ims_latest_anom is not None and eq_ims.latest_anomaly_score is None:
        eq_ims.latest_anomaly_score = round(ims_latest_anom, 4)
        eq_ims.latest_rdi = round(ims_latest_rdi, 2) if ims_latest_rdi is not None else None
        eq_ims.status = ims_status

    eq_cwru = db.get(Equipment, "CWRU-DE-RIG")
    if eq_cwru is None:
        eq_cwru = Equipment(
            id="CWRU-DE-RIG",
            name="2-HP Reliance Electric Motor Drive-End (CWRU)",
            asset_type="SKF 6205-2RS JEM Deep-Groove Ball Bearing",
            location="CWRU Bearing Test Rig",
            dataset_source="CWRU_12K_DE",
            sampling_rate_hz=12000,
            status="READY" if cwru_catalog else "UNAVAILABLE",
        )
        db.add(eq_cwru)

    # 3. Model versions from actual evaluation artifacts
    cwru_report = model_registry.read_json_artifact("cwru_evaluation_report.json")
    if cwru_report:
        db.merge(
            ModelVersion(
                id="CWRU_FAULT_CLASSIFIER_V1",
                name=f"CWRU Fault Classifier ({cwru_report['best_model_name']})",
                task_type="fault_classification",
                algorithm=cwru_report["best_model_name"],
                dataset_name="CWRU_12K_DE",
                metrics_json=json.dumps(cwru_report["model_comparisons"]),
                artifact_path="artifacts/cwru_fault_classifier.joblib",
            )
        )

    ims_report = model_registry.read_json_artifact("ims_anomaly_report.json")
    if ims_report:
        db.merge(
            ModelVersion(
                id="IMS_ANOMALY_DETECTOR_V1",
                name="IMS Vibration Anomaly Detector (Isolation Forest)",
                task_type="anomaly_detection",
                algorithm="IsolationForest",
                dataset_name="NASA_IMS_2ND_TEST",
                metrics_json=json.dumps(ims_report),
                artifact_path="artifacts/ims_anomaly_detector.joblib",
            )
        )

    db.commit()
