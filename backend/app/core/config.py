"""Application configuration for MotorGuard AI backend."""

from __future__ import annotations

from pathlib import Path
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Central configuration with project-relative paths."""

    app_name: str = "MotorGuard AI"
    app_version: str = "1.0.0"
    project_root: Path = Path(__file__).resolve().parents[3]
    data_raw_dir: Path = project_root / "data" / "raw"
    data_processed_dir: Path = project_root / "data" / "processed"
    artifacts_dir: Path = project_root / "artifacts"
    database_url: str = f"sqlite:///{(project_root / 'motorguard.db').as_posix()}"
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]


settings = Settings()
