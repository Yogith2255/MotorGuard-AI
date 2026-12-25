# Technical Demonstration Guide (10-Minute Walkthrough)

1. **Dashboard Overview**: Show the two real industrial datasets (`CWRU_12K_DE` and `NASA_IMS_2ND_TEST`), asset count, and SQLite-backed operational state. Emphasize that no metrics or alerts are hardcoded.
2. **Model Intelligence**: Walk through the CWRU cross-load evaluation (`0–2 HP` train vs `3 HP` held-out test, zero recording overlap):
   - Explain why window-level random splitting causes data leakage and how MotorGuard AI prevents it.
   - Show the model comparison (`RandomForest` 91.71% acc / 0.9294 macro-F1 vs `XGBoost` vs `SVM_RBF`), confusion matrix, and global SHAP feature importance.
3. **AI Predictions & Explainability**:
   - Select a held-out 3 HP CWRU recording (e.g., `108.mat` Inner Race or `133.mat` Outer Race), run inference, and explain the SHAP feature contributions.
   - Run the NASA IMS Anomaly Check and contrast **Model Confidence** (supervised classification) with **Anomaly Score** and **RDI** (unsupervised monitoring).
4. **Equipment Monitoring & Historical Data Replay**:
   - Point out the chronological RMS/Kurtosis/RDI escalation in NASA IMS `2nd_test`.
   - Start **Historical Data Replay – Simulated Streaming** from snapshot `#600` to show live Isolation Forest scoring, chart updates, and real-time alert generation.
5. **Maintenance Center**: Show the generated alerts, supporting feature evidence, and advisory inspection steps, then acknowledge an alert.
