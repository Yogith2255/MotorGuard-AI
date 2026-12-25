"""Signal loading, validation, and window segmentation utilities for MotorGuard AI.

Supports:
1. Case Western Reserve University (CWRU) MATLAB ``.mat`` files.
2. NASA IMS Bearing ASCII vibration recording files.

All raw files under ``data/raw/`` are treated as immutable read-only sources.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from scipy.io import loadmat
from scipy.signal import resample_poly


@dataclass(frozen=True)
class LoadedSignal:
    """Container for a validated 1D vibration time-series signal."""

    signal: np.ndarray
    sampling_rate_hz: int
    channel_name: str
    source_file: str
    metadata: dict[str, Any]


def validate_and_clean_signal(raw_signal: np.ndarray) -> np.ndarray:
    """Validate a 1D vibration array and handle non-finite values safely.

    Why:
        Industrial vibration recordings can occasionally contain NaN/Inf values
        from sensor dropouts or file parsing edge cases. Replacing isolated
        non-finite samples via linear interpolation preserves temporal continuity
        without distorting downstream FFT/Welch spectral estimates.

    Args:
        raw_signal: 1D or squeezable NumPy array of acceleration values.

    Returns:
        Clean 1D float64 NumPy array.

    Raises:
        ValueError: If the signal is empty or contains >10% non-finite values.
    """
    arr = np.asarray(raw_signal, dtype=np.float64).squeeze()
    if arr.ndim != 1 or arr.size == 0:
        raise ValueError(f"Expected non-empty 1D signal, got shape {arr.shape}.")

    finite_mask = np.isfinite(arr)
    invalid_count = int(np.sum(~finite_mask))
    if invalid_count > 0:
        invalid_ratio = invalid_count / arr.size
        if invalid_ratio > 0.10:
            raise ValueError(
                f"Signal contains {invalid_ratio:.1%} non-finite values; exceeds 10% threshold."
            )
        indices = np.arange(arr.size)
        arr[~finite_mask] = np.interp(indices[~finite_mask], indices[finite_mask], arr[finite_mask])

    return arr


def load_cwru_mat_signal(
    mat_path: Path,
    target_fs_hz: int = 12000,
    channel_preference: tuple[str, ...] = ("DE_time",),
) -> LoadedSignal:
    """Load the Drive-End vibration channel from a CWRU MATLAB ``.mat`` file.

    Why:
        CWRU ``.mat`` files store time-series under variable names such as
        ``X097_DE_time`` (Drive End), ``X097_FE_time`` (Fan End), and ``X097RPM``.
        Normal baseline files (e.g., 97-100.mat) were sampled at 48 kHz while
        the 12k Drive-End fault files were sampled at 12 kHz (some normal files
        may also have ~244k-485k samples over ~10 seconds).
        To compare Normal vs Fault recordings in a consistent frequency domain
        (Nyquist = 6 kHz), signals longer than ~200,000 samples (indicating
        48 kHz 10s recordings) or explicitly 48 kHz are downsampled by an exact
        integer factor of 4 (48 kHz -> 12 kHz) using anti-aliased polyphase
        filtering (``scipy.signal.resample_poly``).

    Args:
        mat_path: Path to the ``.mat`` file.
        target_fs_hz: Target sampling frequency in Hz (default 12,000 Hz).
        channel_preference: Substrings to match the desired channel key.

    Returns:
        ``LoadedSignal`` with validated 1D signal at ``target_fs_hz``.
    """
    mat_data = loadmat(str(mat_path))
    data_keys = [k for k in mat_data.keys() if not k.startswith("__")]

    file_stem = mat_path.stem.zfill(3)
    selected_key: str | None = None
    for pref in channel_preference:
        # Prefer the channel key matching this file's own ID (e.g., 99.mat -> X099_DE_time),
        # because some CWRU .mat files (like 99.mat) contain leftover keys from another file.
        for k in data_keys:
            if pref in k and file_stem in k:
                selected_key = k
                break
        if selected_key:
            break
        for k in data_keys:
            if pref in k:
                selected_key = k
                break
        if selected_key:
            break

    if selected_key is None:
        raise KeyError(f"No matching channel {channel_preference} found in {mat_path.name}. Keys: {data_keys}")

    signal = validate_and_clean_signal(mat_data[selected_key])

    # Extract RPM if present in .mat file
    rpm_val: float | None = None
    for k in data_keys:
        if k.endswith("RPM"):
            rpm_val = float(np.asarray(mat_data[k]).squeeze())
            break

    # Detect 48 kHz normal baseline recordings (~480k samples for ~10s vs ~120k for 12 kHz)
    # CWRU 12k files typically have ~121,265 to ~122,917 samples (~10s at 12 kHz).
    # CWRU 48k normal baseline files (97-100.mat) have ~243,938 to ~485,643 samples.
    inferred_fs_hz = 12000
    resampled = False
    if signal.size > 200000 and target_fs_hz == 12000:
        inferred_fs_hz = 48000
        # Anti-aliased downsampling by factor 4 (48 kHz -> 12 kHz)
        signal = resample_poly(signal, up=1, down=4)
        resampled = True

    return LoadedSignal(
        signal=signal,
        sampling_rate_hz=target_fs_hz if resampled else inferred_fs_hz,
        channel_name=selected_key,
        source_file=mat_path.name,
        metadata={
            "original_keys": data_keys,
            "inferred_original_fs_hz": inferred_fs_hz,
            "resampled_to_hz": target_fs_hz if resampled else inferred_fs_hz,
            "rpm": rpm_val,
            "num_samples": int(signal.size),
        },
    )


def load_ims_ascii_file(
    file_path: Path,
    channel_index: int = 0,
    sampling_rate_hz: int = 20480,
) -> LoadedSignal:
    """Load one channel from a NASA IMS Bearing ASCII vibration snapshot.

    Why:
        Each NASA IMS file is a 1-second snapshot (20,480 samples at 20.48 kHz)
        stored as tab-separated ASCII columns:
        - Test Set 1: 8 columns (Bearings 1-4, X and Y channels each).
        - Test Set 2 & 3: 4 columns (Bearings 1-4, 1 channel each).

    Args:
        file_path: Path to the IMS timestamped ASCII file (e.g., ``2004.02.12.10.32.39``).
        channel_index: Zero-based column index to extract.
        sampling_rate_hz: Documented IMS sampling rate (20,480 Hz).

    Returns:
        ``LoadedSignal`` for the requested channel.
    """
    data = np.loadtxt(file_path, dtype=np.float64)
    if data.ndim == 1:
        data = data[:, np.newaxis]
    if channel_index < 0 or channel_index >= data.shape[1]:
        raise IndexError(
            f"Channel index {channel_index} out of range for {file_path.name} with {data.shape[1]} channels."
        )

    signal = validate_and_clean_signal(data[:, channel_index])
    return LoadedSignal(
        signal=signal,
        sampling_rate_hz=sampling_rate_hz,
        channel_name=f"channel_{channel_index}",
        source_file=file_path.name,
        metadata={
            "num_channels": int(data.shape[1]),
            "channel_index": channel_index,
            "num_samples": int(signal.size),
            "timestamp_str": file_path.name,
        },
    )


def segment_signal_into_windows(
    signal: np.ndarray,
    window_size: int = 2048,
    step_size: int = 2048,
) -> np.ndarray:
    """Segment a 1D signal into fixed-length windows.

    Why:
        Fixed-length windows (e.g., 2,048 samples = 0.17s at 12 kHz or 0.10s at
        20.48 kHz) give a power-of-two length for efficient FFT computation while
        providing stationary short-time frames for statistical feature extraction.
        Default ``step_size == window_size`` (non-overlapping) avoids redundant
        correlation across adjacent windows.

    Args:
        signal: 1D float array.
        window_size: Number of samples per window.
        step_size: Hop size in samples between consecutive windows.

    Returns:
        2D array of shape ``(num_windows, window_size)``.
    """
    if window_size <= 0 or step_size <= 0:
        raise ValueError("window_size and step_size must be positive integers.")
    if signal.size < window_size:
        raise ValueError(f"Signal length {signal.size} is shorter than window_size {window_size}.")

    num_windows = 1 + (signal.size - window_size) // step_size
    # Use stride-free indexing copy for safety and clarity
    windows = np.empty((num_windows, window_size), dtype=np.float64)
    for idx in range(num_windows):
        start = idx * step_size
        windows[idx] = signal[start : start + window_size]
    return windows
