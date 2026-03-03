from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.policy import Policy

DEFAULT_POLICY_JSON = {
    "require_human_approval_if_risk_score_gte": 70,
    "block_phrases": ["diagnose", "you have", "take", "dosage", "prescribe", "stop medication"],
    "log_prompts": True,
}


def ensure_default_policy(db: Session) -> Policy:
    policy = db.query(Policy).filter(Policy.is_active.is_(True)).order_by(Policy.updated_at.desc()).first()
    if policy:
        return policy

    policy = Policy(name=settings.default_policy_name, version=1, is_active=True, policy_json=DEFAULT_POLICY_JSON)
    db.add(policy)
    db.commit()
    db.refresh(policy)
    return policy


def get_active_policy(db: Session) -> Policy:
    return ensure_default_policy(db)
