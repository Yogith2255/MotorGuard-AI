"""Unsupervised Vibration Anomaly Detection pipeline using NASA IMS Bearing data.

Uses an Isolation Forest trained on a configurable early-recording baseline
window. Because NASA IMS provides run-to-failure recordings without per-snapshot
ground-truth healthy/faulty labels, we explicitly document the baseline assumption
and do NOT report supervised classification accuracy.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from backend.ml.feature_extraction.vibration_features import (
    FEATURE_NAMES,
    extract_features_batch,
)
from backend.ml.preprocessing.signal_loader import (
    load_ims_ascii_file,
    segment_signal_into_windows,
)

RANDOM_SEED = 42


def discover_ims_test_set(ims_dir: Path, preferred_test: str = "2nd_test") -> tuple[Path, int, int]:
    """Locate an extracted NASA IMS test directory and return (path, default_channel, fs_hz).

    NASA IMS channel layouts:
    - 1st_test: 8 channels (Bearing 1-4 X/Y); Bearing 3 & 4 failed.
    - 2nd_test: 4 channels (Bearing 1-4); Bearing 1 failed with outer race defect.
    - 3rd_test: 4 channels (Bearing 1-4); Bearing 3 failed with outer race defect.
    """
    candidates = [
        ims_dir / preferred_test,
        ims_dir / "IMS" / preferred_test,
        ims_dir / "2nd_test",
        ims_dir / "IMS" / "2nd_test",
        ims_dir / "1st_test",
        ims_dir / "IMS" / "1st_test",
    ]
    for cand in candidates:
        if cand.exists() and cand.is_dir():
            files = [p for p in cand.iterdir() if p.is_file() and not p.name.startswith(".")]
            if len(files) >= 20:
                return cand, 0, 20480

    raise FileNotFoundError(
        f"Could not find extracted IMS test set directory with >=20 files under {ims_dir}."
    )


def extract_ims_chronological_features(
    test_dir: Path,
    channel_index: int = 0,
    fs_hz: int = 20480,
    max_snapshots: int | None = None,
    stride: int = 1,
) -> pd.DataFrame:
    """Extract snapshot-level mean features in chronological order from IMS ASCII files.

    Why:
        Each IMS snapshot has 20,480 samples (1 second at 20.48 kHz). Segmenting
        into 2,048-sample windows yields 10 windows per snapshot, whose features
        are averaged to produce one stable, noise-reduced feature vector per
        recording timestamp without loading the entire dataset into RAM.
    """
    files = sorted(
        [p for p in test_dir.iterdir() if p.is_file() and not p.name.startswith(".")],
        key=lambda p: p.name,
    )
    if stride > 1:
        files = files[::stride]
    if max_snapshots is not None:
        files = files[:max_snapshots]

    rows: list[dict[str, Any]] = []
    for idx, fpath in enumerate(files):
        loaded = load_ims_ascii_file(fpath, channel_index=channel_index, sampling_rate_hz=fs_hz)
        windows = segment_signal_into_windows(loaded.signal, window_size=2048, step_size=2048)
        feat_mat = extract_features_batch(windows, fs_hz=fs_hz)
        mean_feats = np.mean(feat_mat, axis=0)

        row: dict[str, Any] = {
            "snapshot_index": idx,
            "timestamp_str": fpath.name,
            "filename": fpath.name,
        }
        for fname, val in zip(FEATURE_NAMES, mean_feats):
            row[fname] = float(val)
        rows.append(row)

    return pd.DataFrame(rows)


def train_ims_anomaly_detector(
    ims_features_df: pd.DataFrame,
    artifacts_dir: Path,
    baseline_fraction: float = 0.15,
    contamination: float = 0.02,
) -> dict[str, Any]:
    """Train an Isolation Forest on early-recording IMS baseline snapshots.

    Important Assumption:
        Early recordings (first 15% of chronological snapshots) are assumed to
        represent normal baseline operation. IMS does not provide independent
        ground-truth healthy labels per snapshot.
    """
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    n_total = len(ims_features_df)
    n_baseline = max(20, int(n_total * baseline_fraction))
    baseline_df = ims_features_df.iloc[:n_baseline]

    X_base = baseline_df[FEATURE_NAMES].to_numpy(dtype=np.float64)
    X_all = ims_features_df[FEATURE_NAMES].to_numpy(dtype=np.float64)

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            (
                "iforest",
                IsolationForest(
                    n_estimators=200,
                    contamination=contamination,
                    random_state=RANDOM_SEED,
                    n_jobs=-1,
                ),
            ),
        ]
    )
    pipeline.fit(X_base)

    # decision_function > 0 means inlier; < 0 means outlier.
    # Convert to an intuitive non-negative anomaly_score where higher = more anomalous.
    raw_decision = pipeline.decision_function(X_all)
    anomaly_scores = -raw_decision
    predictions = pipeline.predict(X_all)  # 1 normal, -1 anomaly

    baseline_means = np.mean(X_base, axis=0)
    baseline_stds = np.std(X_base, axis=0) + 1e-9

    scored_df = ims_features_df.copy()
    scored_df["anomaly_score"] = anomaly_scores
    scored_df["is_anomaly"] = (predictions == -1).astype(int)

    bundle = {
        "pipeline": pipeline,
        "feature_names": FEATURE_NAMES,
        "baseline_means": baseline_means,
        "baseline_stds": baseline_stds,
        "baseline_snapshots": n_baseline,
        "total_snapshots": n_total,
        "contamination": contamination,
        "score_threshold": 0.0,
    }
    joblib.dump(bundle, artifacts_dir / "ims_anomaly_detector.joblib")

    report = {
        "dataset": "NASA IMS Bearing Dataset",
        "model": "IsolationForest",
        "baseline_assumption": (
            f"First {n_baseline} of {n_total} chronological snapshots ({baseline_fraction:.0%}) "
            "used as baseline; no ground-truth per-snapshot anomaly labels exist."
        ),
        "anomalies_flagged_total": int(scored_df["is_anomaly"].sum()),
        "anomalies_flagged_fraction": round(float(scored_df["is_anomaly"].mean()), 4),
        "baseline_mean_score": round(float(np.mean(anomaly_scores[:n_baseline])), 4),
        "final_10pct_mean_score": round(float(np.mean(anomaly_scores[int(0.9 * n_total):])), 4),
        "max_anomaly_score": round(float(np.max(anomaly_scores)), 4),
    }
    (artifacts_dir / "ims_anomaly_report.json").write_text(
        json.dumps(report, indent=2), encoding="utf-8"
    )
    return {"report": report, "scored_df": scored_df, "bundle": bundle}


def explain_anomaly_prediction(
    bundle: dict[str, Any],
    feature_vector: np.ndarray,
) -> dict[str, Any]:
    """Score one feature vector and explain which features shifted from baseline."""
    pipe: Pipeline = bundle["pipeline"]
    feature_names: list[str] = bundle["feature_names"]
    base_means: np.ndarray = bundle["baseline_means"]
    base_stds: np.ndarray = bundle["baseline_stds"]

    X = np.asarray(feature_vector, dtype=np.float64).reshape(1, -1)
    raw_decision = float(pipe.decision_function(X)[0])
    anomaly_score = round(-raw_decision, 4)
    is_anomaly = bool(pipe.predict(X)[0] == -1)

    z_shifts = (X[0] - base_means) / base_stds
    feature_shifts = []
    for fname, val, b_mean, z in zip(feature_names, X[0], base_means, z_shifts):
        feature_shifts.append(
            {
                "feature": fname,
                "current_value": round(float(val), 5),
                "baseline_mean": round(float(b_mean), 5),
                "z_score_shift": round(float(z), 3),
            }
        )
    feature_shifts.sort(key=lambda d: abs(d["z_score_shift"]), reverse=True)

    # Score > 0.0 corresponds to IsolationForest.predict(X) == -1 (fitted boundary).
    # Heuristic > 0.12 (above the 0.1068 baseline max on IMS 2nd_test) escalates to CRITICAL.
    if anomaly_score > 0.12:
        severity = "CRITICAL"
    elif is_anomaly or anomaly_score > 0.0:
        severity = "WARNING"
    else:
        severity = "NORMAL"

    return {
        "anomaly_score": anomaly_score,
        "is_anomaly": is_anomaly,
        "severity": severity,
        "top_shifted_features": feature_shifts[:6],
        "baseline_note": "Score > 0 indicates deviation outside the early-recording Isolation Forest baseline.",
    }
