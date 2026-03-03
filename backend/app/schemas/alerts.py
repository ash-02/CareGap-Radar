from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, Field


class AlertResponse(BaseModel):
    id: str
    patient_id: str
    index_date: date
    alert_type: str
    status: str
    risk_score: int
    escalation_flag: bool
    features_json: dict
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DecisionRequest(BaseModel):
    decision: str = Field(pattern="^(approve|reject)$")
    reason: str = Field(min_length=3, max_length=500)


class DecisionResponse(BaseModel):
    id: str
    alert_id: str
    actor_user_id: str
    decision: str
    reason: str
    created_at: datetime

    class Config:
        from_attributes = True


class BriefingResponse(BaseModel):
    id: str
    alert_id: str
    briefing_text: str
    safety_flags: list
    model_name: str
    prompt_version: str
    fallback_used: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AlertDetailResponse(BaseModel):
    alert: AlertResponse
    patient: dict
    briefing: BriefingResponse | None
    decisions: list[DecisionResponse]
