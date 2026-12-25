# Model Evaluation Report

## 1. CWRU Bearing Fault Classification (Supervised)

- **Split Strategy**: Recording-level cross-load holdout (`0, 1, 2 HP` = 30 recordings / 1,740 windows for training; `3 HP` = 10 recordings / 591 windows for testing). Zero recording overlap.
- **Validation Results on Held-Out 3 HP Load**:

| Model | Accuracy | Macro Precision | Macro Recall | Macro F1 |
| :--- | :---: | :---: | :---: | :---: |
| **RandomForest (Selected)** | **91.71%** | **94.58%** | **93.08%** | **92.94%** |
| XGBoost | 90.36% | 93.55% | 91.95% | 91.61% |
| SVM (RBF) | 85.45% | 91.83% | 87.91% | 87.64% |

- **RandomForest Confusion Matrix** (rows = true, cols = predicted; order: Ball, Inner Race, Normal, Outer Race):
  - Ball: 177/177
  - Inner Race: 178/178
  - Normal: 59/59
  - Outer Race: 128/177 (49 misclassified as Ball under unseen 3 HP load)

## 2. NASA IMS Vibration Anomaly Detection (Unsupervised)

- **Model**: `IsolationForest` trained on the first 147 of 984 chronological snapshots (15% early-recording baseline).
- **Baseline Mean Anomaly Score**: `-0.1301`
- **Final 10% Mean Anomaly Score**: `+0.1377` (Max: `0.1968`)
- **Degradation Progression**:
  - Baseline Mean RDI: `5.69 / 100`
  - First Warning (`RDI >= 25`): Snapshot `#537`
  - First Critical (`RDI >= 55`): Snapshot `#578`
  - Final RDI: `100.0 / 100` (`5.37x` RMS growth over baseline)
- **Note**: Supervised accuracy is not claimed for IMS because no per-snapshot ground-truth anomaly labels exist.
