# MotorGuard AI

**Predictive maintenance for rotating machinery using vibration signals, machine learning and explainable AI.**


> **Disclaimer:** This is an independent student project built for technical demonstration. It is a software-only simulation using public laboratory bearing datasets. It is not an official KLVIN Technology Labs product or a production-certified industrial system.

## Overview

Unexpected bearing failures cause costly unplanned downtime. MotorGuard AI processes recorded accelerometer signals, extracts 15 time- and frequency-domain features, and runs two separate ML pipelines:

| Pipeline | Dataset | Method |
|---|---|---|
| Fault classification | CWRU Bearing | Random Forest with SHAP explanations |
| Anomaly detection | NASA IMS Bearing | Isolation Forest with baseline z-score explanations |
| Degradation tracking | NASA IMS Bearing | Relative Degradation Index (RDI) |

## Features

- **Dashboard Overview:** asset status, dataset status and recent predictions
- **Equipment Monitoring:** RMS, kurtosis and RDI trends, plus historical data replay as simulated streaming
- **AI Predictions:** fault classification and anomaly scoring with explanations
- **Model Intelligence:** model comparison, confusion matrix and feature importance
- **Maintenance Center:** advisory alerts with acknowledgement

## Architecture

```mermaid
flowchart TD
    A[NASA IMS and CWRU datasets] --> B[Preprocessing and feature extraction]
    B --> C[Fault classifier and SHAP]
    B --> D[Anomaly detector]
    B --> E[Degradation analyzer]
    C --> F[FastAPI backend and SQLite]
    D --> F
    E --> F
    F --> G[React dashboard]
```

**Tech stack**
- **Backend:** FastAPI, Pydantic, SQLAlchemy, SQLite
- **ML:** NumPy, Pandas, SciPy, scikit-learn, XGBoost, SHAP
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Recharts

## Getting Started

### Prerequisites

- Python 3.12
- Node.js 22
- Git
- At least 5 GB of free disk space for the datasets

### Quick start (Windows)

```powershell
git clone https://github.com/Yogith2255/MotorGuard-AI.git
cd MotorGuard-AI

# Creates .venv, installs dependencies and initializes the database
.\setup.ps1

# Download the datasets and train the models
.\.venv\Scripts\python.exe -m backend.scripts.download_datasets
.\.venv\Scripts\python.exe -m backend.scripts.train_models

# Start the backend and frontend
.\run.ps1
```

| Service | URL |
|---|---|
| Dashboard | http://localhost:5173 |
| API documentation | http://127.0.0.1:8000/docs |

### Manual start

Run these from the project root, in two terminals.

```powershell
# Terminal 1: backend
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000

# Terminal 2: frontend
cd frontend
npm run dev
```

## Datasets

| Dataset | Used data | Source |
|---|---|---|
| NASA IMS Bearing | `2nd_test`, 984 snapshots at 20,480 Hz | [data.nasa.gov](https://data.nasa.gov/dataset/ims-bearings) |
| CWRU Bearing | 40 recordings, 4 classes, 0–3 HP | [Case Western Reserve University](https://engineering.case.edu/bearingdatacenter/download-data-file) |

Raw datasets are not stored in Git. The download script saves them to `data/raw/`.

## Results

### Fault classification (CWRU)

Evaluated on the held-out 3 HP load (10 recordings, 591 windows) with no recording shared between training and testing.

| Model | Accuracy | Macro F1 |
|---|---|---|
| **Random Forest (selected)** | **91.71%** | **0.9294** |
| XGBoost | 90.36% | 0.9161 |
| SVM (RBF) | 85.45% | 0.8764 |

The main weakness of the selected model is Outer Race faults: recall is 72%, with the missed windows classified as Ball faults.

### Anomaly detection and degradation (IMS `2nd_test`)

- Mean anomaly score rose from -0.1301 (baseline) to +0.1377 (final 10%).
- RMS grew 5.37 times over the run.
- RDI crossed the Warning level at snapshot 537 and Critical at snapshot 578.

The IMS data has no per-snapshot anomaly labels, so anomaly detection has no accuracy score. RDI is a relative trend index, not a failure probability.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API, database and model status |
| GET | `/api/dashboard/summary` | Operational summary |
| GET | `/api/datasets` | Dataset details and CWRU catalog |
| GET | `/api/equipment` | List assets |
| GET | `/api/equipment/{id}` | Asset details |
| GET | `/api/equipment/{id}/history` | Chronological trends |
| POST | `/api/predictions/fault` | Classify a bearing fault |
| POST | `/api/predictions/anomaly` | Score an anomaly |
| GET | `/api/predictions/recent` | Recent predictions |
| GET | `/api/models/metrics` | Evaluation metrics |
| GET | `/api/alerts` | List alerts |
| POST | `/api/alerts/{id}/acknowledge` | Acknowledge an alert |
| POST | `/api/replay/start` | Start a replay |
| GET | `/api/replay/{id}/next` | Get the next replay step |
| POST | `/api/replay/{id}/pause`, `resume`, `stop` | Control a replay |

## Testing

```powershell
# Backend (from the project root)
.\.venv\Scripts\python.exe -m pytest backend/tests -v

# Frontend
cd frontend
npm test
npm run lint
npm run build
```

## Project Structure

```text
MotorGuard-AI/
├── backend/
│   ├── app/          # API, database, services
│   ├── ml/           # Preprocessing, features, models
│   ├── scripts/      # Dataset download and training
│   └── tests/
├── frontend/         # React dashboard
├── artifacts/        # Trained models and reports
├── docs/             # Detailed documentation
├── setup.ps1
└── run.ps1
```

## Limitations

- The datasets come from controlled laboratory tests. Industrial use would need site-specific baselines and domain adaptation.
- Remaining Useful Life is not estimated, because one run-to-failure sequence cannot support validated error bounds.

## Future Work

- Remaining Useful Life modelling with multiple run-to-failure sequences
- Envelope spectrum (Hilbert) features
- Live data ingestion through OPC-UA or MQTT

## Documentation

- [Architecture](docs/architecture.md)
- [Datasets](docs/datasets.md)
- [ML methodology](docs/ml-methodology.md)
- [Model evaluation](docs/model-evaluation.md)
- [Demonstration guide](docs/demonstration-guide.md)
