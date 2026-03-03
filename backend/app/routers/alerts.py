from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.agents.base import AgentContext
from app.agents.clinical_briefing import ClinicalBriefingAgent
from app.auth.dependencies import require_roles
from app.core.database import get_db
from app.models.ai_briefing import AIBriefing
from app.models.alert import Alert
from app.models.decision import Decision
from app.models.patient import Patient
from app.models.user import User
from app.schemas.alerts import AlertDetailResponse, AlertResponse, BriefingResponse, DecisionRequest
from app.services.audit import log_audit_event

router = APIRouter(prefix="/alerts", tags=["alerts"])
ALERT_READ_ROLES = ("admin", "clinician", "reviewer", "compliance")


@router.get("", response_model=list[AlertResponse])
def list_alerts(
    status: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*ALERT_READ_ROLES)),
) -> list[AlertResponse]:
    query = db.query(Alert)
    if status:
        query = query.filter(Alert.status == status)
    alerts = query.order_by(Alert.created_at.desc()).all()
    return [AlertResponse.model_validate(alert) for alert in alerts]


@router.get("/{alert_id}", response_model=AlertDetailResponse)
def get_alert(
    alert_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*ALERT_READ_ROLES)),
) -> AlertDetailResponse:
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    patient = db.query(Patient).filter(Patient.id == alert.patient_id).first()
    briefing = db.query(AIBriefing).filter(AIBriefing.alert_id == alert.id).order_by(AIBriefing.created_at.desc()).first()
    decisions = db.query(Decision).filter(Decision.alert_id == alert.id).order_by(Decision.created_at.desc()).all()
    log_audit_event(db, action="VIEW_ALERT", entity_type="alert", entity_id=alert.id, actor_user_id=current_user.id)
    return AlertDetailResponse(
        alert=AlertResponse.model_validate(alert),
        patient={"id": patient.id, "full_name": patient.full_name, "external_id": patient.external_id},
        briefing=BriefingResponse.model_validate(briefing) if briefing else None,
        decisions=decisions,
    )


@router.post("/{alert_id}/decision")
def decide_alert(
    alert_id: str,
    payload: DecisionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "clinician", "reviewer")),
) -> dict:
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    decision = Decision(alert_id=alert_id, actor_user_id=current_user.id, decision=payload.decision, reason=payload.reason)
    db.add(decision)
    alert.status = "approved" if payload.decision == "approve" else "rejected"
    db.add(alert)
    db.commit()
    db.refresh(decision)
    log_audit_event(
        db,
        action="APPROVE_ALERT" if payload.decision == "approve" else "REJECT_ALERT",
        entity_type="alert",
        entity_id=alert_id,
        actor_user_id=current_user.id,
        metadata_json={"reason": payload.reason},
    )
    return {"alert_id": alert_id, "status": alert.status, "decision_id": decision.id}


@router.post("/{alert_id}/generate-briefing")
def generate_briefing(
    alert_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "clinician", "reviewer")),
) -> dict:
    return ClinicalBriefingAgent(AgentContext(db=db, actor=current_user)).execute(alert_id=alert_id)
