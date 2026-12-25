# Datasets & Attribution

MotorGuard AI uses two official, publicly verifiable bearing vibration datasets. Raw files are stored under `data/raw/` (excluded from Git) and are never modified.

## 1. NASA IMS Bearing Dataset

- **Official Source**: https://data.nasa.gov/dataset/ims-bearings
- **Archive Used**: `https://data.nasa.gov/docs/legacy/IMS.zip` (`2nd_test` extracted from `2nd_test.rar`)
- **Test Rig**: Rexnord ZA-2115 double-row bearings at 2000 RPM constant shaft speed under 6000 lbs radial load.
- **File Structure (`2nd_test`)**: 984 chronological 1-second ASCII snapshots recorded at 10-minute intervals (`2004.02.12.10.32.39` through `2004.02.19.06.22.39`), 4 columns (Bearings 1–4), sampled at **20,480 Hz** (20,480 samples/snapshot). Bearing 1 (column 0) developed an outer race failure by the end of the run.
- **Limitations**: No per-snapshot ground-truth healthy/faulty labels exist; early recordings are assumed to represent baseline operation. Chronological run-to-failure in an accelerated test rig does not map 1:1 to arbitrary industrial operating hours.

## 2. Case Western Reserve University (CWRU) Bearing Data Center

- **Official Source**: https://engineering.case.edu/bearingdatacenter/download-data-file
- **Subset Used**: 40 `.mat` recordings covering:
  - **Normal Baseline** (`97.mat`–`100.mat`, 0–3 HP). Note: these were sampled at 48 kHz and anti-alias downsampled by factor 4 to **12,000 Hz** to match the 12 kHz fault recordings. Note also that `99.mat` contains leftover `X098_*` keys alongside `X099_*`; `signal_loader.py` explicitly matches the file's own ID.
  - **Inner Race Fault** (`105`–`108`, `169`–`172`, `209`–`212`: 0.007", 0.014", 0.021" at 0–3 HP, 12 kHz Drive-End).
  - **Ball (Rolling Element) Fault** (`118`–`121`, `185`–`188`, `222`–`225`: 0.007", 0.014", 0.021" at 0–3 HP, 12 kHz Drive-End).
  - **Outer Race Fault @ 6:00** (`130`–`133`, `197`–`200`, `234`–`237`: 0.007", 0.014", 0.021" at 0–3 HP, 12 kHz Drive-End).
- **Limitations**: Controlled laboratory test rig with EDM-seeded faults; high accuracy on CWRU does not guarantee identical accuracy on unseen industrial machines with different bearing geometries, variable speeds, or heavy process noise.
