"""FastAPI application entrypoint for MotorGuard AI."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.api.routes import router as api_router
from backend.app.core.config import settings
from backend.app.db.database import SessionLocal, init_db
from backend.app.services.seed_service import sync_metadata_to_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite tables and synchronize dataset/model metadata on startup."""
    init_db()
    db = SessionLocal()
    try:
        sync_metadata_to_db(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Industrial Equipment Predictive Maintenance and Intelligence Platform "
        "(Vibration Analysis, Anomaly Detection, Fault Classification, and Explainable AI)."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
