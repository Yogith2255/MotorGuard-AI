"""Time-domain and frequency-domain vibration feature extraction for MotorGuard AI.

All features are computed deterministically from a 1D vibration window and its
sampling rate (Hz). Mathematical definitions are documented inline so the
feature pipeline can be explained clearly during technical reviews.
"""

from __future__ import annotations

import numpy as np
from scipy.signal import welch
from scipy.stats import kurtosis, skew

# Canonical ordered list of extracted feature names used across training & inference
FEATURE_NAMES: list[str] = [
    "rms",
    "std_dev",
    "variance",
    "skewness",
    "kurtosis",
    "peak_to_peak",
    "crest_factor",
    "shape_factor",
    "impulse_factor",
    "spectral_energy",
    "dominant_freq_hz",
    "spectral_centroid_hz",
    "band_energy_low",
    "band_energy_mid",
    "band_energy_high",
]


def extract_window_features(window: np.ndarray, fs_hz: int) -> dict[str, float]:
    """Extract 15 physical time- and frequency-domain features from one signal window.

    Mathematical Definitions:
        Time-Domain (measuring amplitude, energy, and impulsiveness):
        - RMS = sqrt(mean(x^2)): Overall vibration energy level.
        - Std Dev / Variance: AC oscillation spread around the mean.
        - Skewness: Asymmetry of amplitude distribution (0 for symmetric).
        - Kurtosis (excess + 3, Fisher=False): Peakedness; healthy bearings
          approximate Gaussian (~3.0), while early spalling impulses push > 3.5.
        - Peak-to-Peak = max(x) - min(x): Total excursion range.
        - Crest Factor = max(|x|) / RMS: Sensitivity to sharp impact spikes.
        - Shape Factor = RMS / mean(|x|): Waveform shape indicator.
        - Impulse Factor = max(|x|) / mean(|x|): Impact severity indicator.

        Frequency-Domain (using Hann-windowed FFT and Welch PSD):
        - Spectral Energy = sum(|X(f)|^2) / N: Total frequency-domain power.
        - Dominant Freq (Hz): Frequency bin with highest Welch PSD magnitude.
        - Spectral Centroid (Hz) = sum(f * P(f)) / sum(P(f)): Center of mass of spectrum.
        - Band Energy Ratios (Low / Mid / High): Fraction of Welch PSD power in
          [0, 0.15*Fs_nyq), [0.15*Fs_nyq, 0.50*Fs_nyq), and [0.50*Fs_nyq, Fs_nyq],
          capturing shaft/unbalance harmonics, bearing fault frequencies, and
          high-frequency structural resonance respectively.

    Args:
        window: 1D NumPy array of vibration acceleration samples.
        fs_hz: Sampling frequency in Hz (e.g., 12000 for CWRU, 20480 for IMS).

    Returns:
        Dictionary mapping each feature name in ``FEATURE_NAMES`` to a float.
    """
    x = np.asarray(window, dtype=np.float64)
    if x.ndim != 1 or x.size < 16:
        raise ValueError(f"Expected 1D window with >=16 samples, got shape {x.shape}.")

    # Remove DC offset so spectral energy reflects dynamic vibration only
    x_centered = x - np.mean(x)
    abs_x = np.abs(x_centered)

    eps = 1e-12
    rms = float(np.sqrt(np.mean(x_centered ** 2)))
    std_dev = float(np.std(x_centered, ddof=0))
    variance = float(std_dev ** 2)
    mean_abs = float(np.mean(abs_x)) + eps
    peak = float(np.max(abs_x))
    peak_to_peak = float(np.max(x_centered) - np.min(x_centered))

    crest_factor = float(peak / (rms + eps))
    shape_factor = float(rms / mean_abs)
    impulse_factor = float(peak / mean_abs)

    # Guard against constant zero signals for higher-order moments
    if std_dev < eps:
        skew_val = 0.0
        kurt_val = 3.0
    else:
        skew_val = float(skew(x_centered, bias=False))
        kurt_val = float(kurtosis(x_centered, fisher=False, bias=False))

    # Real FFT with Hann window to reduce spectral leakage
    hann = np.hanning(x_centered.size)
    fft_vals = np.fft.rfft(x_centered * hann)
    spectral_energy = float(np.sum(np.abs(fft_vals) ** 2) / x_centered.size)

    # Welch Power Spectral Density for smooth, low-variance spectral estimates
    nperseg = min(512, x_centered.size)
    freqs, psd = welch(x_centered, fs=fs_hz, nperseg=nperseg)
    psd_sum = float(np.sum(psd)) + eps

    dominant_freq_hz = float(freqs[int(np.argmax(psd))])
    spectral_centroid_hz = float(np.sum(freqs * psd) / psd_sum)

    nyquist = fs_hz / 2.0
    low_mask = freqs < (0.15 * nyquist)
    mid_mask = (freqs >= (0.15 * nyquist)) & (freqs < (0.50 * nyquist))
    high_mask = freqs >= (0.50 * nyquist)

    band_energy_low = float(np.sum(psd[low_mask]) / psd_sum)
    band_energy_mid = float(np.sum(psd[mid_mask]) / psd_sum)
    band_energy_high = float(np.sum(psd[high_mask]) / psd_sum)

    return {
        "rms": rms,
        "std_dev": std_dev,
        "variance": variance,
        "skewness": skew_val,
        "kurtosis": kurt_val,
        "peak_to_peak": peak_to_peak,
        "crest_factor": crest_factor,
        "shape_factor": shape_factor,
        "impulse_factor": impulse_factor,
        "spectral_energy": spectral_energy,
        "dominant_freq_hz": dominant_freq_hz,
        "spectral_centroid_hz": spectral_centroid_hz,
        "band_energy_low": band_energy_low,
        "band_energy_mid": band_energy_mid,
        "band_energy_high": band_energy_high,
    }


def extract_features_batch(windows: np.ndarray, fs_hz: int) -> np.ndarray:
    """Extract feature matrix of shape ``(num_windows, len(FEATURE_NAMES))``."""
    rows = [
        [extract_window_features(win, fs_hz)[name] for name in FEATURE_NAMES]
        for win in windows
    ]
    return np.asarray(rows, dtype=np.float64)
