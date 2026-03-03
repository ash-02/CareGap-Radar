from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import require_roles
from app.core.database import get_db
from app.models.audit_log import AuditLog
from app.models.user import User
from app.schemas.common import AuditLogResponse
from app.schemas.metrics import MetricsResponse
from app.services.audit import log_audit_event
from app.services.metrics import get_monitoring_metrics

router = APIRouter(tags=["compliance"])


@router.get("/audit-logs", response_model=list[AuditLogResponse])
def audit_logs(
    action: str | None = None,
    entity_type: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "compliance")),
) -> list[AuditLogResponse]:
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action == action)
    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type)
    logs = query.order_by(AuditLog.created_at.desc()).limit(200).all()
    log_audit_event(
        db,
        action="VIEW_AUDIT",
        entity_type="audit_log",
        entity_id="query",
        actor_user_id=current_user.id,
        metadata_json={"action_filter": action, "entity_type_filter": entity_type},
    )
    return [AuditLogResponse.model_validate(log) for log in logs]


@router.get("/metrics", response_model=MetricsResponse)
def metrics(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "compliance")),
) -> MetricsResponse:
    return MetricsResponse(**get_monitoring_metrics(db))
