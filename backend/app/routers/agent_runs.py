from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth.dependencies import require_roles
from app.core.database import get_db
from app.models.agent_run import AgentRun
from app.models.user import User
from app.schemas.common import AgentRunResponse
from app.services.audit import log_audit_event

router = APIRouter(prefix="/agent-runs", tags=["agent-runs"])
TRACE_READ_ROLES = ("admin", "clinician", "reviewer", "compliance")


@router.get("", response_model=list[AgentRunResponse])
def list_agent_runs(
    related_entity_type: str | None = None,
    related_entity_id: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*TRACE_READ_ROLES)),
) -> list[AgentRunResponse]:
    query = db.query(AgentRun)
    if related_entity_type:
        query = query.filter(AgentRun.related_entity_type == related_entity_type)
    if related_entity_id:
        query = query.filter(AgentRun.related_entity_id == related_entity_id)
    runs = query.order_by(AgentRun.created_at.desc()).all()
    log_audit_event(
        db,
        action="VIEW_AGENT_RUNS",
        entity_type="agent_run",
        entity_id=related_entity_id or "all",
        actor_user_id=current_user.id,
        metadata_json={"related_entity_type": related_entity_type},
    )
    return [AgentRunResponse.model_validate(run) for run in runs]


@router.get("/{run_id}", response_model=AgentRunResponse)
def get_agent_run(
    run_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*TRACE_READ_ROLES)),
) -> AgentRunResponse:
    run = db.query(AgentRun).filter(AgentRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent run not found")
    log_audit_event(db, action="VIEW_AGENT_RUNS", entity_type="agent_run", entity_id=run_id, actor_user_id=current_user.id)
    return AgentRunResponse.model_validate(run)
