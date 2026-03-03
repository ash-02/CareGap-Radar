from __future__ import annotations

from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from app.auth.dependencies import require_roles
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import MessageResponse
from app.services.audit import log_audit_event
from app.services.ingest import ingest_csv_content
from app.services.post_ingest import run_post_ingest_pipelines
from app.services.seed import seed_synthetic_data

router = APIRouter(tags=["admin"])


@router.post("/seed")
def seed_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
) -> dict:
    result = seed_synthetic_data(db)
    auto_run_summary = run_post_ingest_pipelines(db, actor=current_user, pipeline_candidates=result.get("pipeline_candidates", []))
    response = {key: value for key, value in result.items() if key != "pipeline_candidates"} | auto_run_summary
    log_audit_event(
        db,
        action="SEED_DATA",
        entity_type="system",
        entity_id="seed",
        actor_user_id=current_user.id,
        metadata_json=response,
    )
    return response


@router.post("/ingest/csv", response_model=MessageResponse)
async def ingest_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
) -> MessageResponse:
    contents = await file.read()
    result = ingest_csv_content(db, contents)
    auto_run_summary = run_post_ingest_pipelines(db, actor=current_user, pipeline_candidates=result.get("pipeline_candidates", []))
    audit_metadata = {"filename": file.filename, **{key: value for key, value in result.items() if key != "pipeline_candidates"}, **auto_run_summary}
    log_audit_event(
        db,
        action="UPLOAD_DATA",
        entity_type="system",
        entity_id="csv-upload",
        actor_user_id=current_user.id,
        metadata_json=audit_metadata,
    )
    return MessageResponse(
        message=(
            f"CSV ingested: {result['observations_upserted']} observations upserted. "
            f"Auto-ran {auto_run_summary['pipeline_runs_triggered']} patient workflow"
            f"{'' if auto_run_summary['pipeline_runs_triggered'] == 1 else 's'}."
        )
    )
