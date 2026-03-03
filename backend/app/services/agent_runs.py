from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.agent_run import AgentRun
from app.services.audit import log_audit_event


def record_agent_run(
    db: Session,
    *,
    agent_name: str,
    input_json: dict,
    output_json: dict,
    tools_used: list[str],
    trace_json: dict,
    related_entity_type: str,
    related_entity_id: str,
    actor_user_id: str | None,
) -> AgentRun:
    run = AgentRun(
        agent_name=agent_name,
        input_json=input_json,
        output_json=output_json,
        tools_used=tools_used,
        trace_json=trace_json,
        related_entity_type=related_entity_type,
        related_entity_id=related_entity_id,
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    log_audit_event(
        db,
        action="AGENT_RUN",
        entity_type="agent_run",
        entity_id=run.id,
        actor_user_id=actor_user_id,
        metadata_json={"agent_name": agent_name, "related_entity_type": related_entity_type, "related_entity_id": related_entity_id},
    )
    return run


def relate_agent_run(db: Session, *, agent_run_id: str, related_entity_type: str, related_entity_id: str) -> AgentRun | None:
    run = db.query(AgentRun).filter(AgentRun.id == agent_run_id).first()
    if not run:
        return None
    run.related_entity_type = related_entity_type
    run.related_entity_id = related_entity_id
    db.add(run)
    db.commit()
    db.refresh(run)
    return run
