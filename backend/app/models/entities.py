"""SQLAlchemy ORM entities for MotorGuard AI operational metadata."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Equipment(Base):
    """Monitored industrial rotating equipment asset."""

    __tablename__ = "equipment"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    asset_type: Mapped[str] = mapped_column(String(64), nullable=False)
    location: Mapped[str] = mapped_column(String(128), nullable=False)
    dataset_source: Mapped[str] = mapped_column(String(64), nullable=False)
    sampling_rate_hz: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="UNKNOWN", index=True)
    latest_anomaly_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    latest_rdi: Mapped[float | None] = mapped_column(Float, nullable=True)
    latest_fault_class: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    predictions: Mapped[list[PredictionHistory]] = relationship(back_populates="equipment")
    alerts: Mapped[list[MaintenanceAlert]] = relationship(back_populates="equipment")


class DatasetMetadata(Base):
    """Metadata and availability status for ingested official datasets."""

    __tablename__ = "dataset_metadata"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    source_url: Mapped[str] = mapped_column(String(256), nullable=False)
    recording_count: Mapped[int] = mapped_column(Integer, default=0)
    sampling_rate_hz: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ModelVersion(Base):
    """Registered trained ML model artifact and its validation metrics."""

    __tablename__ = "model_versions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    task_type: Mapped[str] = mapped_column(String(64), nullable=False)
    algorithm: Mapped[str] = mapped_column(String(64), nullable=False)
    dataset_name: Mapped[str] = mapped_column(String(128), nullable=False)
    metrics_json: Mapped[str] = mapped_column(Text, nullable=False)
    artifact_path: Mapped[str] = mapped_column(String(256), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class PredictionHistory(Base):
    """Persisted record of ML anomaly or fault classification predictions."""

    __tablename__ = "prediction_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    equipment_id: Mapped[str] = mapped_column(ForeignKey("equipment.id"), index=True)
    prediction_type: Mapped[str] = mapped_column(String(32), index=True)  # "anomaly" | "fault"
    predicted_label: Mapped[str] = mapped_column(String(64), nullable=False)
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    anomaly_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    rdi_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    explanation_json: Mapped[str] = mapped_column(Text, nullable=False)
    source_recording: Mapped[str] = mapped_column(String(128), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, index=True)

    equipment: Mapped[Equipment] = relationship(back_populates="predictions")


class MaintenanceAlert(Base):
    """Advisory maintenance alerts generated from real ML inference outputs."""

    __tablename__ = "maintenance_alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    equipment_id: Mapped[str] = mapped_column(ForeignKey("equipment.id"), index=True)
    severity: Mapped[str] = mapped_column(String(32), index=True)  # INFO | WARNING | CRITICAL
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_json: Mapped[str] = mapped_column(Text, nullable=False)
    recommended_steps_json: Mapped[str] = mapped_column(Text, nullable=False)
    acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, index=True)

    equipment: Mapped[Equipment] = relationship(back_populates="alerts")


class ReplaySession(Base):
    """State tracking for Historical Data Replay - Simulated Streaming sessions."""

    __tablename__ = "replay_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    equipment_id: Mapped[str] = mapped_column(String(64), nullable=False)
    dataset_name: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="RUNNING", index=True)
    current_index: Mapped[int] = mapped_column(Integer, default=0)
    total_steps: Mapped[int] = mapped_column(Integer, default=0)
    speed_ms: Mapped[int] = mapped_column(Integer, default=600)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)
