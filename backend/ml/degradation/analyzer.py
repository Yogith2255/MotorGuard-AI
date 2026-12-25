"""Chronological Degradation Analysis module for NASA IMS Bearing recordings.

Computes a transparent, mathematically documented Relative Degradation Index (RDI)
by comparing rolling-smoothed vibration indicators (RMS, Kurtosis, Crest Factor,
Spectral Energy, and Isolation Forest Anomaly Score) against the early-recording
baseline.

Important:
    The RDI is a relative mathematical trend indicator (0 to 100 scale), NOT a
    calibrated probability of failure or Remaining Useful Life (RUL) prediction.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd


def compute_degradation_trends(
    scored_ims_df: pd.DataFrame,
    artifacts_dir: Path,
    baseline_fraction: float = 0.15,
    smoothing_window: int = 10,
) -> dict[str, Any]:
    """Compute chronological vibration trends and Relative Degradation Index (RDI).

    Mathematical Formula for RDI:
        For each key indicator k in {rms, kurtosis, spectral_energy, anomaly_score}:
        1. Compute baseline median B_k and robust scale S_k = IQR(B_k) + eps
           over the first ``baseline_fraction`` of snapshots.
        2. Compute non-negative standardized excess E_k(t) = max(0, (x_k(t) - B_k) / S_k).
        3. Smooth each excess series with a causal rolling mean of ``smoothing_window``.
        4. Combine via weighted sum:
           raw_rdi(t) = 0.40 * E_rms(t) + 0.25 * E_kurt(t) + 0.20 * E_spec(t) + 0.15 * E_anom(t)
        5. Map to [0, 100] via saturating transform:
           RDI(t) = 100 * (1 - exp(-raw_rdi(t) / 6.0))
        So RDI ~ 0-15 indicates baseline behavior, 15-45 indicates emerging
        vibration growth, and > 45 indicates severe relative degradation.
    """
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    df = scored_ims_df.sort_values("snapshot_index").reset_index(drop=True).copy()
    n_total = len(df)
    n_base = max(20, int(n_total * baseline_fraction))
    base = df.iloc[:n_base]

    def robust_excess(col: str) -> np.ndarray:
        vals = df[col].to_numpy(dtype=np.float64)
        b_vals = base[col].to_numpy(dtype=np.float64)
        med = float(np.median(b_vals))
        iqr = float(np.percentile(b_vals, 75) - np.percentile(b_vals, 25))
        scale = max(iqr, float(np.std(b_vals)), 1e-6)
        excess = np.maximum(0.0, (vals - med) / scale)
        return pd.Series(excess).rolling(window=smoothing_window, min_periods=1).mean().to_numpy()

    e_rms = robust_excess("rms")
    e_kurt = robust_excess("kurtosis")
    e_spec = robust_excess("spectral_energy")
    e_anom = robust_excess("anomaly_score")

    raw_rdi = 0.40 * e_rms + 0.25 * e_kurt + 0.20 * e_spec + 0.15 * e_anom
    rdi = 100.0 * (1.0 - np.exp(-raw_rdi / 6.0))

    df["rms_smoothed"] = df["rms"].rolling(window=smoothing_window, min_periods=1).mean()
    df["kurtosis_smoothed"] = df["kurtosis"].rolling(window=smoothing_window, min_periods=1).mean()
    df["relative_degradation_index"] = np.round(rdi, 2)

    # Identify stage transitions
    warning_indices = df.index[df["relative_degradation_index"] >= 25.0].tolist()
    critical_indices = df.index[df["relative_degradation_index"] >= 55.0].tolist()

    summary = {
        "total_snapshots": int(n_total),
        "baseline_snapshots": int(n_base),
        "initial_rdi": round(float(rdi[0]), 2),
        "baseline_mean_rdi": round(float(np.mean(rdi[:n_base])), 2),
        "final_rdi": round(float(rdi[-1]), 2),
        "peak_rdi": round(float(np.max(rdi)), 2),
        "first_warning_snapshot": int(warning_indices[0]) if warning_indices else None,
        "first_critical_snapshot": int(critical_indices[0]) if critical_indices else None,
        "rms_growth_ratio": round(float(df["rms_smoothed"].iloc[-1] / (df["rms_smoothed"].iloc[:n_base].mean() + 1e-9)), 2),
        "formula_note": (
            "RDI is a 0-100 relative mathematical trend index based on baseline-normalized "
            "RMS (40%), Kurtosis (25%), Spectral Energy (20%), and Anomaly Score (15%). "
            "It is NOT a calibrated probability of failure or Remaining Useful Life."
        ),
    }

    (artifacts_dir / "ims_degradation_summary.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8"
    )
    return {"summary": summary, "trend_df": df}
