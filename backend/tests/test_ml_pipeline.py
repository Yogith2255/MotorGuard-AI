"""Unit and integration tests for signal preprocessing, feature extraction, and ML models."""

from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest

from backend.ml.fault_classification.classifier import (
    explain_fault_prediction,
    split_by_recording,
)
from backend.ml.feature_extraction.vibration_features import (
    FEATURE_NAMES,
    extract_features_batch,
    extract_window_features,
)
from backend.ml.preprocessing.signal_loader import (
    load_cwru_mat_signal,
    segment_signal_into_windows,
    validate_and_clean_signal,
)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
CWRU_DIR = PROJECT_ROOT / "data" / "raw" / "cwru"
ARTIFACTS_DIR = PROJECT_ROOT / "artifacts"


def test_validate_and_clean_signal_interpolates_isolated_nans() -> None:
    arr = np.array([1.0, np.nan, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0])
    cleaned = validate_and_clean_signal(arr)
    assert np.isfinite(cleaned).all()
    assert cleaned[1] == pytest.approx(2.0, abs=1e-6)


def test_validate_and_clean_signal_rejects_excessive_nans() -> None:
    arr = np.array([1.0, np.nan, np.nan, 4.0])
    with pytest.raises(ValueError, match="exceeds 10%"):
        validate_and_clean_signal(arr)


def test_segment_signal_into_windows_shape() -> None:
    sig = np.arange(5000, dtype=np.float64)
    windows = segment_signal_into_windows(sig, window_size=2048, step_size=2048)
    assert windows.shape == (2, 2048)
    assert windows[0, 0] == 0.0
    assert windows[1, 0] == 2048.0


def test_extract_window_features_analytical_sine() -> None:
    fs = 12000
    t = np.arange(2048) / fs
    freq_hz = 300.0
    amplitude = 2.0
    sig = amplitude * np.sin(2.0 * np.pi * freq_hz * t)

    feats = extract_window_features(sig, fs_hz=fs)
    assert set(feats.keys()) == set(FEATURE_NAMES)
    # RMS of A*sin(wt) is A / sqrt(2)
    assert feats["rms"] == pytest.approx(amplitude / np.sqrt(2.0), rel=0.02)
    # Dominant frequency from Welch PSD should be close to 300 Hz
    assert abs(feats["dominant_freq_hz"] - freq_hz) < 35.0
    # Kurtosis of a pure sine wave is 1.5
    assert feats["kurtosis"] == pytest.approx(1.5, abs=0.1)


def test_extract_features_batch_shape() -> None:
    windows = np.random.default_rng(42).normal(0, 1, size=(5, 2048))
    mat = extract_features_batch(windows, fs_hz=12000)
    assert mat.shape == (5, len(FEATURE_NAMES))
    assert np.isfinite(mat).all()


def test_split_by_recording_prevents_data_leakage() -> None:
    df = pd.DataFrame(
        {
            "file_id": ["97", "97", "100", "100", "105", "105", "108", "108"],
            "load_hp": [0, 0, 3, 3, 0, 0, 3, 3],
            "label": ["Normal", "Normal", "Normal", "Normal", "Inner Race", "Inner Race", "Inner Race", "Inner Race"],
        }
    )
    train_df, test_df, info = split_by_recording(df, test_load_hp=3)
    assert info["overlap_recordings"] == 0
    assert set(train_df["file_id"]).isdisjoint(set(test_df["file_id"]))


def test_cwru_99_mat_reads_own_channel_not_98() -> None:
    p98 = CWRU_DIR / "98.mat"
    p99 = CWRU_DIR / "99.mat"
    if not (p98.exists() and p99.exists()):
        pytest.skip("CWRU raw files not downloaded")
    s98 = load_cwru_mat_signal(p98)
    s99 = load_cwru_mat_signal(p99)
    assert "099" in s99.channel_name
    assert not np.allclose(s98.signal[:1000], s99.signal[:1000])


def test_saved_cwru_classifier_inference_and_shap() -> None:
    model_path = ARTIFACTS_DIR / "cwru_fault_classifier.joblib"
    if not model_path.exists():
        pytest.skip("CWRU model artifact not trained yet")
    bundle = joblib.load(model_path)
    vec = np.zeros(len(FEATURE_NAMES), dtype=np.float64)
    res = explain_fault_prediction(bundle, vec)
    assert res["predicted_class"] in bundle["classes"]
    assert len(res["top_contributing_features"]) == 6
