"""Model training and evaluation runner for MotorGuard AI.

Runs:
1. CWRU Bearing Fault Classification (Random Forest, SVM, XGBoost + SHAP).
2. NASA IMS Vibration Anomaly Detection (Isolation Forest) & Degradation Analysis.

Saves processed feature tables to ``data/processed/`` and trained model bundles
and evaluation reports to ``artifacts/``.

Usage:
    python -m backend.scripts.train_models [--cwru-only] [--ims-only]
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from backend.ml.anomaly_detection.detector import (
    discover_ims_test_set,
    extract_ims_chronological_features,
    train_ims_anomaly_detector,
)
from backend.ml.degradation.analyzer import compute_degradation_trends
from backend.ml.fault_classification.classifier import train_and_evaluate_cwru

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = PROJECT_ROOT / "data" / "raw"
PROCESSED_DIR = PROJECT_ROOT / "data" / "processed"
ARTIFACTS_DIR = PROJECT_ROOT / "artifacts"


def run_cwru() -> None:
    print("\n=== Training CWRU Bearing Fault Classifier ===")
    res = train_and_evaluate_cwru(RAW_DIR / "cwru", ARTIFACTS_DIR)
    print(f"Best model: {res.best_model_name}")
    print("Split summary:", res.split_summary)
    for comp in res.model_comparisons:
        print(" ", comp)
    print("Confusion matrix:", res.best_confusion_matrix)


def run_ims() -> None:
    print("\n=== Training NASA IMS Anomaly Detector & Degradation Analyzer ===")
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    test_dir, ch_idx, fs_hz = discover_ims_test_set(RAW_DIR / "ims", preferred_test="2nd_test")
    print(f"Using IMS test directory: {test_dir} (channel={ch_idx}, fs={fs_hz} Hz)")
    df_ims = extract_ims_chronological_features(test_dir, channel_index=ch_idx, fs_hz=fs_hz)
    print(f"Extracted {len(df_ims)} chronological IMS snapshots.")

    anom_res = train_ims_anomaly_detector(df_ims, ARTIFACTS_DIR)
    print("Anomaly report:", anom_res["report"])

    deg_res = compute_degradation_trends(anom_res["scored_df"], ARTIFACTS_DIR)
    print("Degradation summary:", deg_res["summary"])

    out_csv = PROCESSED_DIR / "ims_2nd_test_features.csv"
    deg_res["trend_df"].to_csv(out_csv, index=False)
    print(f"Saved processed IMS trend features to {out_csv}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Train MotorGuard AI ML models.")
    parser.add_argument("--cwru-only", action="store_true")
    parser.add_argument("--ims-only", action="store_true")
    args = parser.parse_args()

    if not args.ims_only:
        run_cwru()
    if not args.cwru_only:
        run_ims()

    print("\nTraining complete.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
