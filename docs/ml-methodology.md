# AI/ML Methodology

## 1. Signal Preprocessing & Feature Engineering

Each 1D vibration signal is validated for non-finite values, segmented into non-overlapping 2,048-sample windows, and converted into 15 physical features (`backend/ml/feature_extraction/vibration_features.py`):

- **Time-Domain**: RMS, Standard Deviation, Variance, Skewness, Kurtosis (`fisher=False`), Peak-to-Peak, Crest Factor, Shape Factor, Impulse Factor.
- **Frequency-Domain (Hann-windowed FFT & Welch PSD)**: Total Spectral Energy, Dominant Frequency (Hz), Spectral Centroid (Hz), and Low/Mid/High Spectral Band Energy Ratios (`< 0.15*Nyquist`, `0.15–0.50*Nyquist`, `>= 0.50*Nyquist`).

## 2. Module A: Unsupervised Anomaly Detection (NASA IMS)

- **Algorithm**: `IsolationForest` (`n_estimators=200`, `contamination=0.02`, `random_state=42`) inside a `StandardScaler` pipeline.
- **Baseline**: First 15% of chronological snapshots in `2nd_test` (with explicit documentation that no ground-truth per-snapshot labels exist).
- **Output**: Continuous anomaly score (`-decision_function`, where `> 0` indicates deviation outside baseline) and per-feature baseline z-score shifts.

## 3. Module B: Bearing Fault Classification (CWRU)

- **Algorithms Compared**: `RandomForestClassifier`, `SVC(kernel='rbf')`, and `XGBClassifier`, each wrapped in a `StandardScaler` `sklearn.pipeline.Pipeline`.
- **Leakage Prevention**: Strict recording-level holdout (`split_by_recording`): recordings at 0, 1, and 2 HP (30 `.mat` files, 1,740 windows) form the training set; recordings at **3 HP** (10 `.mat` files, 591 windows) form the held-out test set. Zero recordings overlap between train and test.
- **Explainability**: `shap.TreeExplainer` computes per-prediction and global SHAP feature contributions.

## 4. Module C: Relative Degradation Index (RDI)

- Computed chronologically on NASA IMS `2nd_test` using baseline-normalized (median/IQR) excess of smoothed RMS (40%), Kurtosis (25%), Spectral Energy (20%), and Anomaly Score (15%), mapped to `[0, 100]` via `100 * (1 - exp(-raw / 6))`.
- **RUL Note**: Remaining Useful Life (RUL) estimation is intentionally omitted because a single run-to-failure trajectory (`2nd_test`) cannot support a statistically validated RUL target with error bounds.
