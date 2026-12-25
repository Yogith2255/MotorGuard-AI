"""ML model loading, inference, explainability, and alert generation service."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.entities import Equipment, MaintenanceAlert, PredictionHistory
from backend.ml.anomaly_detection.detector import (
    discover_ims_test_set,
    explain_anomaly_prediction,
)
from backend.ml.feature_extraction.vibration_features import (
    FEATURE_NAMES,
    extract_window_features,
)
from backend.ml.fault_classification.classifier import explain_fault_prediction
from backend.ml.preprocessing.signal_loader import (
    load_cwru_mat_signal,
    load_ims_ascii_file,
    segment_signal_into_windows,
)

ADVISORY_STEPS_BY_FAULT: dict[str, list[str]] = {
    "Inner Race": [
        "Inspect drive-end bearing inner raceway for spalling or pitting during next scheduled stop.",
        "Verify shaft fit, interference tolerance, and axial preload alignment.",
        "Check lubrication film quality and oil/grease debris for metallic particles.",
    ],
    "Outer Race": [
        "Inspect outer race load-zone (6:00 position) for fatigue flaking or brinelling.",
        "Verify bearing housing bore roundness and mounting alignment.",
        "Monitor high-frequency envelope spectrum and RMS trend at shorter intervals.",
    ],
    "Ball": [
        "Inspect rolling elements (balls) and cage for surface wear or flat spots.",
        "Check for lubricant contamination or inadequate grease replenishment.",
        "Schedule bearing replacement kit readiness if RMS or kurtosis continues rising.",
    ],
    "Normal": [
        "Continue routine condition monitoring schedule; no fault signature detected.",
    ],
}


class MLModelRegistry:
    """Lazy-loading cache for trained ML artifacts and evaluation reports."""

    def __init__(self) -> None:
        self._cwru_bundle: dict[str, Any] | None = None
        self._ims_bundle: dict[str, Any] | None = None

    def get_cwru_bundle(self) -> dict[str, Any] | None:
        path = settings.artifacts_dir / "cwru_fault_classifier.joblib"
        if self._cwru_bundle is None and path.exists():
            self._cwru_bundle = joblib.load(path)
        return self._cwru_bundle

    def get_ims_bundle(self) -> dict[str, Any] | None:
        path = settings.artifacts_dir / "ims_anomaly_detector.joblib"
        if self._ims_bundle is None and path.exists():
            self._ims_bundle = joblib.load(path)
        return self._ims_bundle

    def reload(self) -> None:
        self._cwru_bundle = None
        self._ims_bundle = None

    @staticmethod
    def read_json_artifact(filename: str) -> dict[str, Any] | None:
        path = settings.artifacts_dir / filename
        if not path.exists():
            return None
        return json.loads(path.read_text(encoding="utf-8"))


model_registry = MLModelRegistry()


def get_cwru_recordings_catalog() -> list[dict[str, Any]]:
    """Return verified CWRU recordings from cwru_manifest.json."""
    manifest_path = settings.data_raw_dir / "cwru" / "cwru_manifest.json"
    if not manifest_path.exists():
        return []
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    return data.get("records", [])


def load_ims_processed_history() -> pd.DataFrame | None:
    """Load precomputed chronological IMS trend features CSV if available."""
    csv_path = settings.data_processed_dir / "ims_2nd_test_features.csv"
    if not csv_path.exists():
        return None
    return pd.read_csv(csv_path)


def run_fault_classification_inference(
    db: Session,
    equipment_id: str,
    file_id: str | None = None,
    window_index: int = 0,
    signal_window: list[float] | None = None,
    sampling_rate_hz: int = 12000,
) -> dict[str, Any]:
    """Run CWRU fault classification + SHAP explanation and persist to SQLite."""
    bundle = model_registry.get_cwru_bundle()
    if bundle is None:
        raise RuntimeError("CWRU fault classification model is not trained or loaded.")

    equipment = db.get(Equipment, equipment_id)
    if equipment is None:
        raise LookupError(f"Equipment '{equipment_id}' not found.")

    source_desc = "custom_signal_window"
    true_label_note: str | None = None

    if signal_window is not None:
        win_arr = np.asarray(signal_window, dtype=np.float64)
        feats_dict = extract_window_features(win_arr, fs_hz=sampling_rate_hz)
    else:
        catalog = get_cwru_recordings_catalog()
        if not catalog:
            raise FileNotFoundError("CWRU dataset manifest not found.")
        target_id = file_id or "105"
        match = next((r for r in catalog if r["file_id"] == target_id), None)
        if match is None:
            raise LookupError(f"CWRU recording file_id '{target_id}' not found in manifest.")

        mat_path = settings.data_raw_dir / "cwru" / match["filename"]
        loaded = load_cwru_mat_signal(mat_path, target_fs_hz=12000)
        windows = segment_signal_into_windows(loaded.signal, window_size=2048, step_size=2048)
        safe_idx = min(window_index, len(windows) - 1)
        win_arr = windows[safe_idx]
        feats_dict = extract_window_features(win_arr, fs_hz=loaded.sampling_rate_hz)
        source_desc = f"{match['filename']} (window {safe_idx}/{len(windows) - 1}, code={match['code']})"
        true_label_note = match["label"]

    feat_vec = np.array([feats_dict[name] for name in FEATURE_NAMES], dtype=np.float64)
    result = explain_fault_prediction(bundle, feat_vec)
    result["equipment_id"] = equipment_id
    result["source_recording"] = source_desc
    result["documented_label"] = true_label_note
    result["extracted_features"] = {k: round(v, 5) for k, v in feats_dict.items()}

    # Persist prediction to SQLite
    pred_row = PredictionHistory(
        equipment_id=equipment_id,
        prediction_type="fault",
        predicted_label=result["predicted_class"],
        confidence=result["confidence"],
        explanation_json=json.dumps(result["top_contributing_features"]),
        source_recording=source_desc,
    )
    db.add(pred_row)

    equipment.latest_fault_class = result["predicted_class"]
    equipment.status = "HEALTHY" if result["predicted_class"] == "Normal" else "CRITICAL"

    # Generate real advisory alert if a bearing fault is detected
    if result["predicted_class"] != "Normal":
        steps = ADVISORY_STEPS_BY_FAULT.get(result["predicted_class"], [])
        alert = MaintenanceAlert(
            equipment_id=equipment_id,
            severity="CRITICAL" if (result["confidence"] or 0) >= 0.75 else "WARNING",
            title=f"Bearing Fault Signature Detected: {result['predicted_class']}",
            description=(
                f"Fault classifier predicted '{result['predicted_class']}' "
                f"(confidence {result['confidence']:.1%}) on {source_desc}."
            ),
            evidence_json=json.dumps(
                {
                    "predicted_class": result["predicted_class"],
                    "confidence": result["confidence"],
                    "top_contributing_features": result["top_contributing_features"][:4],
                }
            ),
            recommended_steps_json=json.dumps(steps),
        )
        db.add(alert)

    db.commit()
    db.refresh(pred_row)
    result["prediction_id"] = pred_row.id
    result["created_at"] = pred_row.created_at.isoformat()
    return result


def run_anomaly_inference(
    db: Session,
    equipment_id: str,
    snapshot_filename: str | None = None,
    signal_window: list[float] | None = None,
    sampling_rate_hz: int = 20480,
) -> dict[str, Any]:
    """Run IMS Isolation Forest anomaly inference and persist results to SQLite."""
    bundle = model_registry.get_ims_bundle()
    if bundle is None:
        raise RuntimeError("IMS anomaly detection model is not trained or loaded.")

    equipment = db.get(Equipment, equipment_id)
    if equipment is None:
        raise LookupError(f"Equipment '{equipment_id}' not found.")

    source_desc = "custom_signal_window"
    rdi_val: float | None = None

    if signal_window is not None:
        win_arr = np.asarray(signal_window, dtype=np.float64)
        feats_dict = extract_window_features(win_arr, fs_hz=sampling_rate_hz)
        feat_vec = np.array([feats_dict[name] for name in FEATURE_NAMES], dtype=np.float64)
    else:
        hist_df = load_ims_processed_history()
        if hist_df is not None and not hist_df.empty:
            if snapshot_filename:
                sub = hist_df[hist_df["filename"] == snapshot_filename]
                if sub.empty:
                    raise LookupError(f"IMS snapshot '{snapshot_filename}' not found.")
                row = sub.iloc[0]
            else:
                row = hist_df.iloc[-1]
            feat_vec = np.array([float(row[name]) for name in FEATURE_NAMES], dtype=np.float64)
            feats_dict = {name: float(row[name]) for name in FEATURE_NAMES}
            rdi_val = float(row["relative_degradation_index"])
            source_desc = str(row["filename"])
        else:
            test_dir, ch_idx, fs_hz = discover_ims_test_set(settings.data_raw_dir / "ims")
            files = sorted([p for p in test_dir.iterdir() if p.is_file()])
            target = (test_dir / snapshot_filename) if snapshot_filename else files[-1]
            loaded = load_ims_ascii_file(target, channel_index=ch_idx, sampling_rate_hz=fs_hz)
            windows = segment_signal_into_windows(loaded.signal, 2048, 2048)
            feats_dict = extract_window_features(windows[0], fs_hz=fs_hz)
            feat_vec = np.array([feats_dict[name] for name in FEATURE_NAMES], dtype=np.float64)
            source_desc = target.name

    result = explain_anomaly_prediction(bundle, feat_vec)
    result["equipment_id"] = equipment_id
    result["source_recording"] = source_desc
    result["relative_degradation_index"] = rdi_val
    result["extracted_features"] = {k: round(v, 5) for k, v in feats_dict.items()}

    pred_row = PredictionHistory(
        equipment_id=equipment_id,
        prediction_type="anomaly",
        predicted_label=result["severity"],
        anomaly_score=result["anomaly_score"],
        rdi_value=rdi_val,
        explanation_json=json.dumps(result["top_shifted_features"]),
        source_recording=source_desc,
    )
    db.add(pred_row)

    equipment.latest_anomaly_score = result["anomaly_score"]
    if rdi_val is not None:
        equipment.latest_rdi = rdi_val
    equipment.status = "HEALTHY" if result["severity"] == "NORMAL" else result["severity"]

    if result["is_anomaly"]:
        alert = MaintenanceAlert(
            equipment_id=equipment_id,
            severity=result["severity"],
            title=f"Vibration Anomaly Detected ({result['severity']})",
            description=(
                f"Isolation Forest anomaly score {result['anomaly_score']:.4f} exceeded baseline "
                f"on snapshot {source_desc}."
            ),
            evidence_json=json.dumps(
                {
                    "anomaly_score": result["anomaly_score"],
                    "relative_degradation_index": rdi_val,
                    "top_shifted_features": result["top_shifted_features"][:4],
                }
            ),
            recommended_steps_json=json.dumps(
                [
                    "Inspect bearing housing temperature and vibration RMS trend.",
                    "Compare current spectral band energy against early-recording baseline.",
                    "Schedule physical bearing inspection if elevated anomaly scores persist.",
                ]
            ),
        )
        db.add(alert)

    db.commit()
    db.refresh(pred_row)
    result["prediction_id"] = pred_row.id
    result["created_at"] = pred_row.created_at.isoformat()
    return result
