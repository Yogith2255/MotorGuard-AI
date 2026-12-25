"""Dataset download and verification script for MotorGuard AI.

Downloads official datasets into ``data/raw/`` without modifying original files:
1. CWRU Bearing Data Center (12 kHz Drive-End Faults + Normal Baseline).
2. NASA IMS Bearing Dataset (run-to-failure vibration recordings).

Usage:
    python -m backend.scripts.download_datasets [--skip-ims] [--skip-cwru]
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import zipfile
from pathlib import Path
from typing import Any

import httpx

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = PROJECT_ROOT / "data" / "raw"
CWRU_DIR = RAW_DIR / "cwru"
IMS_DIR = RAW_DIR / "ims"

MIN_FREE_DISK_GB = 5.0

NASA_IMS_URL = "https://data.nasa.gov/docs/legacy/IMS.zip"
CWRU_BASE_URL = "https://engineering.case.edu/sites/default/files"

# Verified CWRU Bearing Data Center file mapping (12 kHz Drive End + Normal Baseline)
# Source: https://engineering.case.edu/bearingdatacenter/normal-baseline-data
#         https://engineering.case.edu/bearingdatacenter/12k-drive-end-bearing-fault-data
CWRU_MANIFEST: list[dict[str, Any]] = [
    # Normal Baseline (4 recordings at 0, 1, 2, 3 HP)
    {"file_id": "97", "label": "Normal", "code": "Normal_0", "fault_diameter_in": 0.0, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "98", "label": "Normal", "code": "Normal_1", "fault_diameter_in": 0.0, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "99", "label": "Normal", "code": "Normal_2", "fault_diameter_in": 0.0, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "100", "label": "Normal", "code": "Normal_3", "fault_diameter_in": 0.0, "load_hp": 3, "approx_rpm": 1730},
    # Inner Race Fault (0.007", 0.014", 0.021" across 0-3 HP)
    {"file_id": "105", "label": "Inner Race", "code": "IR007_0", "fault_diameter_in": 0.007, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "106", "label": "Inner Race", "code": "IR007_1", "fault_diameter_in": 0.007, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "107", "label": "Inner Race", "code": "IR007_2", "fault_diameter_in": 0.007, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "108", "label": "Inner Race", "code": "IR007_3", "fault_diameter_in": 0.007, "load_hp": 3, "approx_rpm": 1730},
    {"file_id": "169", "label": "Inner Race", "code": "IR014_0", "fault_diameter_in": 0.014, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "170", "label": "Inner Race", "code": "IR014_1", "fault_diameter_in": 0.014, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "171", "label": "Inner Race", "code": "IR014_2", "fault_diameter_in": 0.014, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "172", "label": "Inner Race", "code": "IR014_3", "fault_diameter_in": 0.014, "load_hp": 3, "approx_rpm": 1730},
    {"file_id": "209", "label": "Inner Race", "code": "IR021_0", "fault_diameter_in": 0.021, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "210", "label": "Inner Race", "code": "IR021_1", "fault_diameter_in": 0.021, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "211", "label": "Inner Race", "code": "IR021_2", "fault_diameter_in": 0.021, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "212", "label": "Inner Race", "code": "IR021_3", "fault_diameter_in": 0.021, "load_hp": 3, "approx_rpm": 1730},
    # Rolling Element (Ball) Fault (0.007", 0.014", 0.021" across 0-3 HP)
    {"file_id": "118", "label": "Ball", "code": "B007_0", "fault_diameter_in": 0.007, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "119", "label": "Ball", "code": "B007_1", "fault_diameter_in": 0.007, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "120", "label": "Ball", "code": "B007_2", "fault_diameter_in": 0.007, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "121", "label": "Ball", "code": "B007_3", "fault_diameter_in": 0.007, "load_hp": 3, "approx_rpm": 1730},
    {"file_id": "185", "label": "Ball", "code": "B014_0", "fault_diameter_in": 0.014, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "186", "label": "Ball", "code": "B014_1", "fault_diameter_in": 0.014, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "187", "label": "Ball", "code": "B014_2", "fault_diameter_in": 0.014, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "188", "label": "Ball", "code": "B014_3", "fault_diameter_in": 0.014, "load_hp": 3, "approx_rpm": 1730},
    {"file_id": "222", "label": "Ball", "code": "B021_0", "fault_diameter_in": 0.021, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "223", "label": "Ball", "code": "B021_1", "fault_diameter_in": 0.021, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "224", "label": "Ball", "code": "B021_2", "fault_diameter_in": 0.021, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "225", "label": "Ball", "code": "B021_3", "fault_diameter_in": 0.021, "load_hp": 3, "approx_rpm": 1730},
    # Outer Race Fault @ 6:00 position (0.007", 0.014", 0.021" across 0-3 HP)
    {"file_id": "130", "label": "Outer Race", "code": "OR007@6_0", "fault_diameter_in": 0.007, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "131", "label": "Outer Race", "code": "OR007@6_1", "fault_diameter_in": 0.007, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "132", "label": "Outer Race", "code": "OR007@6_2", "fault_diameter_in": 0.007, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "133", "label": "Outer Race", "code": "OR007@6_3", "fault_diameter_in": 0.007, "load_hp": 3, "approx_rpm": 1730},
    {"file_id": "197", "label": "Outer Race", "code": "OR014@6_0", "fault_diameter_in": 0.014, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "198", "label": "Outer Race", "code": "OR014@6_1", "fault_diameter_in": 0.014, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "199", "label": "Outer Race", "code": "OR014@6_2", "fault_diameter_in": 0.014, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "200", "label": "Outer Race", "code": "OR014@6_3", "fault_diameter_in": 0.014, "load_hp": 3, "approx_rpm": 1730},
    {"file_id": "234", "label": "Outer Race", "code": "OR021@6_0", "fault_diameter_in": 0.021, "load_hp": 0, "approx_rpm": 1797},
    {"file_id": "235", "label": "Outer Race", "code": "OR021@6_1", "fault_diameter_in": 0.021, "load_hp": 1, "approx_rpm": 1772},
    {"file_id": "236", "label": "Outer Race", "code": "OR021@6_2", "fault_diameter_in": 0.021, "load_hp": 2, "approx_rpm": 1750},
    {"file_id": "237", "label": "Outer Race", "code": "OR021@6_3", "fault_diameter_in": 0.021, "load_hp": 3, "approx_rpm": 1730},
]


def check_disk_space(target_dir: Path, min_gb: float = MIN_FREE_DISK_GB) -> None:
    """Verify sufficient free disk space before downloading large datasets."""
    target_dir.mkdir(parents=True, exist_ok=True)
    usage = shutil.disk_usage(target_dir)
    free_gb = usage.free / (1024 ** 3)
    print(f"[Disk Check] Free space on {target_dir}: {free_gb:.2f} GB")
    if free_gb < min_gb:
        raise RuntimeError(f"Insufficient disk space: {free_gb:.2f} GB free, need >= {min_gb:.2f} GB.")


def download_file(client: httpx.Client, url: str, dest: Path) -> None:
    """Stream-download a file to disk without holding it in RAM."""
    if dest.exists() and dest.stat().st_size > 0:
        print(f"  [Skip] Already exists: {dest.name} ({dest.stat().st_size:,} bytes)")
        return

    tmp_dest = dest.with_suffix(dest.suffix + ".part")
    with client.stream("GET", url, follow_redirects=True) as resp:
        resp.raise_for_status()
        total = int(resp.headers.get("content-length", 0))
        downloaded = 0
        last_pct = -1
        with tmp_dest.open("wb") as f:
            for chunk in resp.iter_bytes(chunk_size=1024 * 256):
                f.write(chunk)
                downloaded += len(chunk)
                if total > 0:
                    pct = int(downloaded * 100 / total)
                    if pct >= last_pct + 10:
                        print(f"  [Download] {dest.name}: {pct}% ({downloaded / (1024**2):.1f} MB)")
                        last_pct = pct
    tmp_dest.replace(dest)
    print(f"  [Done] {dest.name} ({dest.stat().st_size:,} bytes)")


def download_cwru(client: httpx.Client) -> None:
    """Download selected CWRU .mat files and save verified metadata manifest."""
    CWRU_DIR.mkdir(parents=True, exist_ok=True)
    manifest_records: list[dict[str, Any]] = []
    print(f"\n=== Downloading CWRU Bearing Dataset ({len(CWRU_MANIFEST)} files) ===")
    for entry in CWRU_MANIFEST:
        file_id = entry["file_id"]
        url = f"{CWRU_BASE_URL}/{file_id}.mat"
        dest = CWRU_DIR / f"{file_id}.mat"
        download_file(client, url, dest)
        record = dict(entry)
        record["filename"] = dest.name
        record["source_url"] = url
        manifest_records.append(record)

    manifest_path = CWRU_DIR / "cwru_manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "dataset": "CWRU Bearing Data Center",
                "source_portal": "https://engineering.case.edu/bearingdatacenter/download-data-file",
                "records": manifest_records,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"[Manifest] Saved {manifest_path}")


def download_ims(client: httpx.Client) -> None:
    """Download NASA IMS Bearing Dataset archive and extract top-level contents."""
    IMS_DIR.mkdir(parents=True, exist_ok=True)
    zip_path = IMS_DIR / "IMS.zip"
    print("\n=== Downloading NASA IMS Bearing Dataset ===")
    download_file(client, NASA_IMS_URL, zip_path)

    extracted_marker = IMS_DIR / ".extracted"
    if not extracted_marker.exists():
        print("  [Extract] Extracting IMS.zip...")
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(IMS_DIR)
        extracted_marker.write_text("ok", encoding="utf-8")
        print("  [Extract] Complete.")
    else:
        print("  [Skip] IMS.zip already extracted.")

    # Extract 2nd_test.rar using Windows built-in tar (bsdtar) if needed
    second_test_dir = IMS_DIR / "2nd_test"
    rar_path = IMS_DIR / "IMS" / "2nd_test.rar"
    if not second_test_dir.exists() and rar_path.exists():
        import subprocess
        print("  [Extract] Extracting 2nd_test.rar via tar...")
        subprocess.run(["tar", "-xf", str(rar_path), "-C", str(IMS_DIR)], check=True)
        print("  [Extract] 2nd_test extracted.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Download official CWRU and NASA IMS datasets.")
    parser.add_argument("--skip-cwru", action="store_true", help="Skip CWRU download")
    parser.add_argument("--skip-ims", action="store_true", help="Skip NASA IMS download")
    args = parser.parse_args()

    check_disk_space(RAW_DIR)

    timeout = httpx.Timeout(connect=30.0, read=120.0, write=30.0, pool=30.0)
    with httpx.Client(timeout=timeout, headers={"User-Agent": "MotorGuard-AI/1.0"}) as client:
        if not args.skip_cwru:
            download_cwru(client)
        if not args.skip_ims:
            download_ims(client)

    print("\nDataset download complete.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
