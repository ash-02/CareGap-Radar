from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth.dependencies import require_roles
from app.core.database import get_db
from app.models.policy import Policy
from app.models.user import User
from app.schemas.policies import PolicyResponse, PolicyUpdateRequest
from app.services.audit import log_audit_event
from app.services.policies import get_active_policy

router = APIRouter(prefix="/policies", tags=["policies"])


@router.get("", response_model=list[PolicyResponse])
def list_policies(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "compliance", "clinician", "reviewer")),
) -> list[PolicyResponse]:
    policies = db.query(Policy).order_by(Policy.updated_at.desc()).all()
    return [PolicyResponse.model_validate(policy) for policy in policies]


@router.put("/{policy_id}", response_model=PolicyResponse)
def update_policy(
    policy_id: str,
    payload: PolicyUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
) -> PolicyResponse:
    policy = db.query(Policy).filter(Policy.id == policy_id).first()
    if not policy:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Policy not found")
    policy.name = payload.name
    policy.policy_json = payload.policy_json
    policy.version += 1
    db.add(policy)
    db.commit()
    db.refresh(policy)
    log_audit_event(
        db,
        action="UPDATE_POLICY",
        entity_type="policy",
        entity_id=policy.id,
        actor_user_id=current_user.id,
        metadata_json={"version": policy.version},
    )
    return PolicyResponse.model_validate(policy)


@router.get("/active", response_model=PolicyResponse)
def active_policy(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "compliance", "clinician", "reviewer")),
) -> PolicyResponse:
    return PolicyResponse.model_validate(get_active_policy(db))
