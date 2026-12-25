# MotorGuard AI — System Architecture

## 1. High-Level Overview

MotorGuard AI is a software-only industrial predictive maintenance platform that ingests real public vibration datasets, extracts physical time- and frequency-domain features, runs separate dataset-specific ML pipelines, persists operational metadata in SQLite, and serves an interactive React + TypeScript intelligence dashboard.

```
[Official Datasets: NASA IMS & CWRU] (data/raw/ - immutable)
        │
        ▼
[Preprocessing & Feature Extraction] (backend/ml/preprocessing, feature_extraction)
        │
        ├──► [CWRU Fault Classifier (RF/SVM/XGB + SHAP)] ──► artifacts/cwru_*.joblib
        ├──► [IMS Anomaly Detector (Isolation Forest)]   ──► artifacts/ims_anomaly_detector.joblib
        └──► [IMS Degradation Analyzer (RDI)]            ──► data/processed/ims_2nd_test_features.csv
        │
        ▼
[FastAPI Backend + SQLite] (backend/app/ + motorguard.db)
        │
        ▼
[React + Vite + TypeScript + Recharts UI] (frontend/)
```

## 2. Backend Layers (`backend/app/`)

- **`core/config.py`**: Project-relative paths and CORS configuration.
- **`db/database.py` & `models/entities.py`**: SQLAlchemy ORM models (`Equipment`, `DatasetMetadata`, `ModelVersion`, `PredictionHistory`, `MaintenanceAlert`, `ReplaySession`) backed by SQLite (`motorguard.db`). High-frequency raw vibration waveforms remain on disk; only operational metadata, predictions, and alerts are stored in SQLite.
- **`services/ml_service.py`**: Lazy-loads trained `.joblib` model bundles, runs real-time feature extraction and inference, computes SHAP or baseline z-score explanations, and generates advisory `MaintenanceAlert` rows when thresholds are crossed.
- **`api/routes.py`**: REST API endpoints for health, dashboard summary, datasets, equipment history, anomaly/fault inference, model evaluation metrics, alerts, and Historical Data Replay.

## 3. Frontend Layers (`frontend/src/`)

- **`services/apiClient.ts`**: Typed fetch wrapper for all FastAPI endpoints.
- **`pages/`**:
  - `DashboardPage.tsx`: Operational overview, asset status, dataset ingestion status, recent inference activity.
  - `MonitoringPage.tsx`: Chronological RMS/Kurtosis/RDI charts and **Historical Data Replay – Simulated Streaming** controls.
  - `PredictionsPage.tsx`: Interactive CWRU fault classifier (with SHAP feature contributions) and IMS anomaly scorer (with baseline z-score shifts).
  - `ModelsPage.tsx`: Model comparison table, confusion matrix, leakage-free split verification, and global feature importance.
  - `MaintenancePage.tsx`: Advisory maintenance alerts, evidence, and acknowledgment workflow.
