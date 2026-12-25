"""REST API routes for MotorGuard AI."""

from __future__ import annotations

import json
import uuid
from typing import Any

import numpy as np
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.db.database import get_db
from backend.app.models.entities import (
    DatasetMetadata,
    Equipment,
    MaintenanceAlert,
    ModelVersion,
    PredictionHistory,
    ReplaySession,
)
from backend.app.schemas.api_schemas import (
    AnomalyPredictRequest,
    FaultPredictRequest,
    HealthResponse,
    ReplayControlResponse,
    ReplayStartRequest,
)
from backend.app.services.ml_service import (
    get_cwru_recordings_catalog,
    load_ims_processed_history,
    model_registry,
    run_anomaly_inference,
    run_fault_classification_inference,
)
from backend.ml.anomaly_detection.detector import explain_anomaly_prediction
from backend.ml.feature_extraction.vibration_features import FEATURE_NAMES

router = APIRouter(prefix="/api", tags=["MotorGuard AI"])


@router.get("/health", response_model=HealthResponse)
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """Verify API, SQLite database, and ML model availability."""
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    return HealthResponse(
        status="ok" if db_ok else "degraded",
        app_name=settings.app_name,
        version=settings.app_version,
        database_ok=db_ok,
        cwru_model_loaded=model_registry.get_cwru_bundle() is not None,
        ims_model_loaded=model_registry.get_ims_bundle() is not None,
    )


@router.get("/dashboard/summary")
def get_dashboard_summary(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Return aggregated operational summary derived strictly from SQLite & ML artifacts."""
    equipment_list = db.query(Equipment).all()
    datasets = db.query(DatasetMetadata).all()
    alerts = (
        db.query(MaintenanceAlert)
        .order_by(MaintenanceAlert.created_at.desc())
        .limit(10)
        .all()
    )
    recent_preds = (
        db.query(PredictionHistory)
        .order_by(PredictionHistory.created_at.desc())
        .limit(10)
        .all()
    )
    deg_summary = model_registry.read_json_artifact("ims_degradation_summary.json")
    anom_report = model_registry.read_json_artifact("ims_anomaly_report.json")

    return {
        "total_equipment": len(equipment_list),
        "equipment": [
            {
                "id": e.id,
                "name": e.name,
                "asset_type": e.asset_type,
                "status": e.status,
                "latest_anomaly_score": e.latest_anomaly_score,
                "latest_rdi": e.latest_rdi,
                "latest_fault_class": e.latest_fault_class,
                "sampling_rate_hz": e.sampling_rate_hz,
            }
            for e in equipment_list
        ],
        "datasets": [
            {
                "id": d.id,
                "name": d.name,
                "recording_count": d.recording_count,
                "sampling_rate_hz": d.sampling_rate_hz,
                "status": d.status,
            }
            for d in datasets
        ],
        "unacknowledged_alerts": db.query(MaintenanceAlert).filter(MaintenanceAlert.acknowledged.is_(False)).count(),
        "total_predictions": db.query(PredictionHistory).count(),
        "recent_alerts": [
            {
                "id": a.id,
                "equipment_id": a.equipment_id,
                "severity": a.severity,
                "title": a.title,
                "acknowledged": a.acknowledged,
                "created_at": a.created_at.isoformat(),
            }
            for a in alerts
        ],
        "recent_predictions": [
            {
                "id": p.id,
                "equipment_id": p.equipment_id,
                "prediction_type": p.prediction_type,
                "predicted_label": p.predicted_label,
                "confidence": p.confidence,
                "anomaly_score": p.anomaly_score,
                "source_recording": p.source_recording,
                "created_at": p.created_at.isoformat(),
            }
            for p in recent_preds
        ],
        "degradation_overview": deg_summary,
        "anomaly_overview": anom_report,
    }


@router.get("/datasets")
def list_datasets(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Return ingested dataset metadata and CWRU recording catalog."""
    datasets = db.query(DatasetMetadata).all()
    return {
        "datasets": [
            {
                "id": d.id,
                "name": d.name,
                "source_url": d.source_url,
                "recording_count": d.recording_count,
                "sampling_rate_hz": d.sampling_rate_hz,
                "status": d.status,
                "notes": d.notes,
            }
            for d in datasets
        ],
        "cwru_recordings": get_cwru_recordings_catalog(),
    }


@router.get("/equipment")
def list_equipment(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    """List all monitored equipment assets."""
    rows = db.query(Equipment).all()
    return [
        {
            "id": e.id,
            "name": e.name,
            "asset_type": e.asset_type,
            "location": e.location,
            "dataset_source": e.dataset_source,
            "sampling_rate_hz": e.sampling_rate_hz,
            "status": e.status,
            "latest_anomaly_score": e.latest_anomaly_score,
            "latest_rdi": e.latest_rdi,
            "latest_fault_class": e.latest_fault_class,
            "updated_at": e.updated_at.isoformat() if e.updated_at else None,
        }
        for e in rows
    ]


@router.get("/equipment/{equipment_id}")
def get_equipment_detail(equipment_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Return detailed status and recent predictions for one equipment asset."""
    eq = db.get(Equipment, equipment_id)
    if eq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Equipment '{equipment_id}' not found.")

    preds = (
        db.query(PredictionHistory)
        .filter(PredictionHistory.equipment_id == equipment_id)
        .order_by(PredictionHistory.created_at.desc())
        .limit(20)
        .all()
    )
    return {
        "id": eq.id,
        "name": eq.name,
        "asset_type": eq.asset_type,
        "location": eq.location,
        "dataset_source": eq.dataset_source,
        "sampling_rate_hz": eq.sampling_rate_hz,
        "status": eq.status,
        "latest_anomaly_score": eq.latest_anomaly_score,
        "latest_rdi": eq.latest_rdi,
        "latest_fault_class": eq.latest_fault_class,
        "recent_predictions": [
            {
                "id": p.id,
                "prediction_type": p.prediction_type,
                "predicted_label": p.predicted_label,
                "confidence": p.confidence,
                "anomaly_score": p.anomaly_score,
                "rdi_value": p.rdi_value,
                "source_recording": p.source_recording,
                "created_at": p.created_at.isoformat(),
            }
            for p in preds
        ],
    }


@router.get("/equipment/{equipment_id}/history")
def get_equipment_history(
    equipment_id: str,
    limit: int = Query(default=200, ge=10, le=1000),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Return chronological vibration feature and degradation history for an asset."""
    eq = db.get(Equipment, equipment_id)
    if eq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Equipment '{equipment_id}' not found.")

    if eq.dataset_source == "NASA_IMS_2ND_TEST":
        df = load_ims_processed_history()
        if df is None or df.empty:
            return {"equipment_id": equipment_id, "available": False, "points": []}
        # Downsample uniformly if total rows > limit for responsive chart rendering
        if len(df) > limit:
            indices = np.linspace(0, len(df) - 1, limit, dtype=int)
            df_view = df.iloc[indices]
        else:
            df_view = df
        points = [
            {
                "snapshot_index": int(r["snapshot_index"]),
                "timestamp_str": str(r["timestamp_str"]),
                "rms": round(float(r["rms"]), 5),
                "kurtosis": round(float(r["kurtosis"]), 4),
                "crest_factor": round(float(r["crest_factor"]), 4),
                "spectral_energy": round(float(r["spectral_energy"]), 4),
                "dominant_freq_hz": round(float(r["dominant_freq_hz"]), 2),
                "anomaly_score": round(float(r["anomaly_score"]), 4),
                "is_anomaly": int(r["is_anomaly"]),
                "relative_degradation_index": round(float(r["relative_degradation_index"]), 2),
            }
            for _, r in df_view.iterrows()
        ]
        return {"equipment_id": equipment_id, "available": True, "total_snapshots": len(df), "points": points}

    return {"equipment_id": equipment_id, "available": False, "points": [], "note": "Chronological run-to-failure history applies to IMS assets."}


@router.post("/predictions/anomaly")
def predict_anomaly(req: AnomalyPredictRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Run Isolation Forest anomaly detection on IMS snapshot or raw window."""
    try:
        return run_anomaly_inference(
            db=db,
            equipment_id=req.equipment_id,
            snapshot_filename=req.snapshot_filename,
            signal_window=req.signal_window,
            sampling_rate_hz=req.sampling_rate_hz,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except (RuntimeError, FileNotFoundError) as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc


@router.post("/predictions/fault")
def predict_fault(req: FaultPredictRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Run CWRU bearing fault classification with SHAP explanation."""
    try:
        return run_fault_classification_inference(
            db=db,
            equipment_id=req.equipment_id,
            file_id=req.file_id,
            window_index=req.window_index,
            signal_window=req.signal_window,
            sampling_rate_hz=req.sampling_rate_hz,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except (RuntimeError, FileNotFoundError) as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc


@router.get("/predictions/recent")
def get_recent_predictions(
    limit: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    """Return recent persisted predictions with explanations."""
    rows = (
        db.query(PredictionHistory)
        .order_by(PredictionHistory.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": p.id,
            "equipment_id": p.equipment_id,
            "prediction_type": p.prediction_type,
            "predicted_label": p.predicted_label,
            "confidence": p.confidence,
            "anomaly_score": p.anomaly_score,
            "rdi_value": p.rdi_value,
            "explanation": json.loads(p.explanation_json),
            "source_recording": p.source_recording,
            "created_at": p.created_at.isoformat(),
        }
        for p in rows
    ]


@router.get("/models/metrics")
def get_model_metrics(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Return real evaluation metrics, confusion matrix, SHAP importance, and split details."""
    cwru_report = model_registry.read_json_artifact("cwru_evaluation_report.json")
    ims_report = model_registry.read_json_artifact("ims_anomaly_report.json")
    deg_summary = model_registry.read_json_artifact("ims_degradation_summary.json")
    versions = db.query(ModelVersion).all()

    return {
        "cwru_classification": cwru_report,
        "ims_anomaly_detection": ims_report,
        "ims_degradation": deg_summary,
        "registered_models": [
            {
                "id": v.id,
                "name": v.name,
                "task_type": v.task_type,
                "algorithm": v.algorithm,
                "dataset_name": v.dataset_name,
                "artifact_path": v.artifact_path,
            }
            for v in versions
        ],
    }


@router.get("/alerts")
def list_alerts(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    """Return verified maintenance alerts generated from ML outputs."""
    rows = (
        db.query(MaintenanceAlert)
        .order_by(MaintenanceAlert.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": a.id,
            "equipment_id": a.equipment_id,
            "severity": a.severity,
            "title": a.title,
            "description": a.description,
            "evidence": json.loads(a.evidence_json),
            "recommended_steps": json.loads(a.recommended_steps_json),
            "advisory_notice": "Advisory recommendation generated from ML model output; verify via physical inspection.",
            "acknowledged": a.acknowledged,
            "created_at": a.created_at.isoformat(),
        }
        for a in rows
    ]


@router.post("/alerts/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Mark a maintenance alert as acknowledged."""
    alert = db.get(MaintenanceAlert, alert_id)
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Alert {alert_id} not found.")
    alert.acknowledged = True
    db.commit()
    return {"id": alert.id, "acknowledged": True}


@router.post("/replay/start", response_model=ReplayControlResponse)
def start_replay(req: ReplayStartRequest, db: Session = Depends(get_db)) -> ReplayControlResponse:
    """Start a Historical Data Replay – Simulated Streaming session on IMS data."""
    df = load_ims_processed_history()
    if df is None or df.empty:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Processed IMS dataset is not available for historical replay.",
        )

    session_id = str(uuid.uuid4())[:12]
    start_idx = min(req.start_index, len(df) - 1)
    session = ReplaySession(
        id=session_id,
        equipment_id=req.equipment_id,
        dataset_name=req.dataset_name,
        status="RUNNING",
        current_index=start_idx,
        total_steps=len(df),
        speed_ms=req.speed_ms,
    )
    db.add(session)
    db.commit()
    return ReplayControlResponse(
        session_id=session.id,
        equipment_id=session.equipment_id,
        dataset_name=session.dataset_name,
        status=session.status,
        current_index=session.current_index,
        total_steps=session.total_steps,
        speed_ms=session.speed_ms,
    )


@router.get("/replay/{session_id}/next")
def replay_next_step(session_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Advance historical replay by one snapshot and invoke real Isolation Forest inference."""
    session = db.get(ReplaySession, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Replay session '{session_id}' not found.")

    if session.status == "STOPPED":
        return {"session_id": session_id, "status": "STOPPED", "completed": True}
    if session.status == "PAUSED":
        return {"session_id": session_id, "status": "PAUSED", "current_index": session.current_index}

    df = load_ims_processed_history()
    bundle = model_registry.get_ims_bundle()
    if df is None or bundle is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="IMS replay data or model unavailable.")

    if session.current_index >= len(df):
        session.status = "COMPLETED"
        db.commit()
        return {"session_id": session_id, "status": "COMPLETED", "completed": True}

    row = df.iloc[session.current_index]
    feat_vec = np.array([float(row[name]) for name in FEATURE_NAMES], dtype=np.float64)
    inference = explain_anomaly_prediction(bundle, feat_vec)
    rdi_val = round(float(row["relative_degradation_index"]), 2)

    eq = db.get(Equipment, session.equipment_id)
    if eq is not None:
        eq.latest_anomaly_score = inference["anomaly_score"]
        eq.latest_rdi = rdi_val
        eq.status = "HEALTHY" if inference["severity"] == "NORMAL" else inference["severity"]

    # Create a maintenance alert when critical anomaly threshold is crossed during replay
    generated_alert = False
    if inference["severity"] == "CRITICAL":
        existing_recent = (
            db.query(MaintenanceAlert)
            .filter(
                MaintenanceAlert.equipment_id == session.equipment_id,
                MaintenanceAlert.acknowledged.is_(False),
                MaintenanceAlert.severity == "CRITICAL",
            )
            .count()
        )
        if existing_recent < 5:
            db.add(
                MaintenanceAlert(
                    equipment_id=session.equipment_id,
                    severity="CRITICAL",
                    title="Historical Replay: Critical Vibration Anomaly",
                    description=(
                        f"Simulated streaming at snapshot {row['filename']} produced "
                        f"anomaly score {inference['anomaly_score']:.4f} and RDI {rdi_val}."
                    ),
                    evidence_json=json.dumps(
                        {
                            "snapshot": str(row["filename"]),
                            "anomaly_score": inference["anomaly_score"],
                            "rdi": rdi_val,
                            "top_shifted_features": inference["top_shifted_features"][:3],
                        }
                    ),
                    recommended_steps_json=json.dumps(
                        [
                            "Inspect bearing outer/inner raceway for progressive fatigue spalling.",
                            "Verify RMS and kurtosis escalation against baseline.",
                        ]
                    ),
                )
            )
            generated_alert = True

    step_index = session.current_index
    session.current_index += 1
    if session.current_index >= len(df):
        session.status = "COMPLETED"
    db.commit()

    return {
        "session_id": session_id,
        "label": "Historical Data Replay – Simulated Streaming",
        "status": session.status,
        "current_index": step_index,
        "total_steps": len(df),
        "timestamp_str": str(row["timestamp_str"]),
        "rms": round(float(row["rms"]), 5),
        "kurtosis": round(float(row["kurtosis"]), 4),
        "crest_factor": round(float(row["crest_factor"]), 4),
        "dominant_freq_hz": round(float(row["dominant_freq_hz"]), 2),
        "relative_degradation_index": rdi_val,
        "anomaly_score": inference["anomaly_score"],
        "is_anomaly": inference["is_anomaly"],
        "severity": inference["severity"],
        "top_shifted_features": inference["top_shifted_features"],
        "alert_generated": generated_alert,
    }


@router.post("/replay/{session_id}/pause", response_model=ReplayControlResponse)
def pause_replay(session_id: str, db: Session = Depends(get_db)) -> ReplayControlResponse:
    session = db.get(ReplaySession, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Replay session not found.")
    session.status = "PAUSED"
    db.commit()
    return ReplayControlResponse(
        session_id=session.id,
        equipment_id=session.equipment_id,
        dataset_name=session.dataset_name,
        status=session.status,
        current_index=session.current_index,
        total_steps=session.total_steps,
        speed_ms=session.speed_ms,
    )


@router.post("/replay/{session_id}/resume", response_model=ReplayControlResponse)
def resume_replay(session_id: str, db: Session = Depends(get_db)) -> ReplayControlResponse:
    session = db.get(ReplaySession, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Replay session not found.")
    if session.status == "PAUSED":
        session.status = "RUNNING"
        db.commit()
    return ReplayControlResponse(
        session_id=session.id,
        equipment_id=session.equipment_id,
        dataset_name=session.dataset_name,
        status=session.status,
        current_index=session.current_index,
        total_steps=session.total_steps,
        speed_ms=session.speed_ms,
    )


@router.post("/replay/{session_id}/stop", response_model=ReplayControlResponse)
def stop_replay(session_id: str, db: Session = Depends(get_db)) -> ReplayControlResponse:
    session = db.get(ReplaySession, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Replay session not found.")
    session.status = "STOPPED"
    db.commit()
    return ReplayControlResponse(
        session_id=session.id,
        equipment_id=session.equipment_id,
        dataset_name=session.dataset_name,
        status=session.status,
        current_index=session.current_index,
        total_steps=session.total_steps,
        speed_ms=session.speed_ms,
    )
