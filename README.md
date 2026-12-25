# MotorGuard AI — Industrial Equipment Predictive Maintenance and Intelligence Platform

An independent student AI/ML engineering project demonstrating vibration signal analysis, unsupervised anomaly detection, bearing fault classification, chronological degradation monitoring, explainable AI (SHAP), and simulated historical data streaming.

> **Disclaimer**: This is an independent student project developed for technical demonstration. It is a software-only simulation using public laboratory bearing datasets and is not an official KLVIN Technology Labs product or a production-certified industrial system.

## 1. Problem Statement & Solution

Unexpected rotating-machinery bearing failures cause costly unplanned downtime. **MotorGuard AI** ingests recorded industrial accelerometer signals, extracts 15 time- and frequency-domain vibration features (RMS, kurtosis, crest factor, Welch PSD dominant frequency, spectral band energy), and runs two dataset-specific ML pipelines:
- **Unsupervised Anomaly Detection & Degradation Tracking** (NASA IMS Bearing Dataset)
- **Supervised Bearing Fault Classification with SHAP Explainability** (CWRU Bearing Dataset)

## 2. Main Capabilities

- Automated official dataset download and validation (`data/raw/` kept immutable).
- Reusable signal preprocessing (`.mat` and IMS ASCII loaders, NaN interpolation, anti-aliased 48 kHz → 12 kHz downsampling, 2,048-sample windowing).
- Isolation Forest anomaly detection with baseline z-score shift explanations.
- Cross-load bearing fault classification (`RandomForest`, `XGBoost`, `SVM_RBF`) with strict recording-level splitting and SHAP feature contributions.
- Chronological Relative Degradation Index (RDI) trend tracking.
- **Historical Data Replay – Simulated Streaming** invoking real ML inference and generating advisory maintenance alerts in SQLite.
- React + TypeScript + Recharts dashboard with 5 operational views.

## 3. Architecture

See [docs/architecture.md](docs/architecture.md) for the full system diagram.
- **Backend**: Python 3.12, FastAPI, Pydantic v2, SQLAlchemy, SQLite (`motorguard.db`).
- **ML Stack**: NumPy, Pandas, SciPy, Scikit-learn, XGBoost, SHAP, Joblib.
- **Frontend**: React, Vite, TypeScript, Tailwind CSS, Recharts, Lucide Icons.

## 4. Dataset Sources & Acquisition

- **NASA IMS Bearing Dataset**: https://data.nasa.gov/dataset/ims-bearings (`2nd_test`, 984 snapshots at 20,480 Hz).
- **CWRU Bearing Data Center**: https://engineering.case.edu/bearingdatacenter/download-data-file (40 `.mat` recordings across Normal, Inner Race, Ball, and Outer Race @6:00 at 0–3 HP).

Raw datasets are excluded from Git. Download and train locally via:
```powershell
.\.venv\Scripts\python.exe -m backend.scripts.download_datasets
.\.venv\Scripts\python.exe -m backend.scripts.train_models
```

## 5. Windows 11 Installation & Execution

```powershell
# 1. Automated setup (creates .venv, installs Python & Node deps, initializes SQLite)
.\setup.ps1

# 2. Download datasets & train models (if not already present)
.\.venv\Scripts\python.exe -m backend.scripts.download_datasets
.\.venv\Scripts\python.exe -m backend.scripts.train_models

# 3. Launch Backend (http://127.0.0.1:8000) and Frontend (http://localhost:5173)
.\run.ps1
```

Manual startup:
```powershell
# Terminal 1 (Backend)
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000

# Terminal 2 (Frontend)
cd frontend
npm run dev
```

## 6. Model Evaluation Results

- **CWRU Fault Classification** (held-out 3 HP load, 10 recordings / 591 windows, 0 recording overlap):
  - **RandomForest (Selected)**: `91.71%` Accuracy, `0.9294` Macro F1
  - **XGBoost**: `90.36%` Accuracy, `0.9161` Macro F1
  - **SVM (RBF)**: `85.45%` Accuracy, `0.8764` Macro F1
- **NASA IMS `2nd_test` Anomaly & Degradation**:
  - Isolation Forest baseline mean score: `-0.1301` → final 10% mean score: `+0.1377`
  - RDI escalated from `5.69` (baseline) to `100.0` (`5.37x` RMS growth), crossing Warning at snapshot `#537` and Critical at `#578`.

See [docs/model-evaluation.md](docs/model-evaluation.md) and [docs/ml-methodology.md](docs/ml-methodology.md) for details.

## 7. API Endpoints

- `GET /api/health` — API, SQLite, and ML model readiness
- `GET /api/dashboard/summary` — Operational summary
- `GET /api/datasets` — Dataset metadata and CWRU recording catalog
- `GET /api/equipment` & `GET /api/equipment/{id}/history` — Monitored assets and chronological trends
- `POST /api/predictions/anomaly` & `POST /api/predictions/fault` — Real-time ML inference + explanations
- `GET /api/models/metrics` — Evaluation metrics, confusion matrix, SHAP importance
- `GET /api/alerts` & `POST /api/alerts/{id}/acknowledge` — Advisory maintenance alerts
- `POST /api/replay/start`, `GET /api/replay/{id}/next`, `POST /api/replay/{id}/pause|resume|stop` — Historical Data Replay

## 8. Known Limitations & Future Improvements

- Laboratory bearing datasets (CWRU, IMS) operate under controlled loads and seeded/accelerated faults; industrial deployment requires domain adaptation and site-specific baselines.
- Remaining Useful Life (RUL) is intentionally omitted because a single run-to-failure trajectory does not support validated RUL error bounds.
- Future improvements: multi-unit RUL modeling once multiple run-to-failure trajectories are available, envelope spectrum (hilbert) demodulation features, and live OPC-UA / MQTT ingestion adapters.
