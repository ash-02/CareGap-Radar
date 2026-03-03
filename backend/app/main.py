from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import SessionLocal
from app.routers import admin, agent_runs, agents, alerts, auth, compliance, patients, policies
from app.services.bootstrap import bootstrap_defaults


@asynccontextmanager
async def lifespan(_: FastAPI):
    db = SessionLocal()
    try:
        bootstrap_defaults(db)
    finally:
        db.close()
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(patients.router)
app.include_router(alerts.router)
app.include_router(agents.router)
app.include_router(agent_runs.router)
app.include_router(compliance.router)
app.include_router(policies.router)


@app.get("/health")
def healthcheck() -> dict:
    return {"status": "ok"}
