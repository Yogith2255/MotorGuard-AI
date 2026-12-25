"""Pydantic v2 request and response schemas for MotorGuard AI REST API."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    app_name: str
    version: str
    database_ok: bool
    cwru_model_loaded: bool
    ims_model_loaded: bool


class AnomalyPredictRequest(BaseModel):
    equipment_id: str = Field(..., examples=["IMS-2ND-B1"])
    snapshot_filename: str | None = Field(
        default=None,
        description="Optional IMS snapshot filename; if omitted, uses the latest available snapshot.",
    )
    signal_window: list[float] | None = Field(
        default=None,
        description="Optional raw 1D vibration window (>=16 samples) for direct inference.",
    )
    sampling_rate_hz: int = Field(default=20480, ge=100, le=100000)


class FaultPredictRequest(BaseModel):
    equipment_id: str = Field(..., examples=["CWRU-DE-RIG"])
    file_id: str | None = Field(
        default=None,
        description="CWRU recording file_id (e.g. '105', '97', '130') from cwru_manifest.json.",
    )
    window_index: int = Field(default=0, ge=0)
    signal_window: list[float] | None = Field(
        default=None,
        description="Optional raw 1D vibration window (>=16 samples) for direct inference.",
    )
    sampling_rate_hz: int = Field(default=12000, ge=100, le=100000)


class ReplayStartRequest(BaseModel):
    equipment_id: str = Field(default="IMS-2ND-B1")
    dataset_name: str = Field(default="NASA_IMS_2ND_TEST")
    start_index: int = Field(default=0, ge=0)
    speed_ms: int = Field(default=600, ge=100, le=10000)


class ReplayControlResponse(BaseModel):
    session_id: str
    equipment_id: str
    dataset_name: str
    status: str
    current_index: int
    total_steps: int
    speed_ms: int
    label: str = "Historical Data Replay – Simulated Streaming"


class EquipmentSummary(BaseModel):
    id: str
    name: str
    asset_type: str
    location: str
    dataset_source: str
    sampling_rate_hz: int
    status: str
    latest_anomaly_score: float | None
    latest_rdi: float | None
    latest_fault_class: str | None
    updated_at: datetime | None


class AlertOut(BaseModel):
    id: int
    equipment_id: str
    severity: str
    title: str
    description: str
    evidence: dict[str, Any]
    recommended_steps: list[str]
    advisory_notice: str = "Advisory recommendation generated from ML model output; verify via physical inspection."
    acknowledged: bool
    created_at: datetime
