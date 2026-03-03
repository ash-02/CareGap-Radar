from __future__ import annotations

from datetime import date

from pydantic import BaseModel


class SignalAnalysisRequest(BaseModel):
    patient_id: str
    index_date: date


class SignalAnalysisResponse(BaseModel):
    features_json: dict
    recommended_alert_candidates: list[str]
    agent_run_id: str


class TriageGovernanceRequest(BaseModel):
    patient_id: str
    index_date: date
    features_json: dict


class TriageGovernanceResponse(BaseModel):
    alert_id: str
    risk_score: int
    status: str
    escalation_flag: bool
    agent_run_id: str


class ClinicalBriefingRequest(BaseModel):
    alert_id: str


class ClinicalBriefingResponse(BaseModel):
    ai_briefing_id: str
    briefing_text: str
    safety_flags: list
    agent_run_id: str


class CareGapRunResponse(BaseModel):
    patient_id: str
    alert_id: str
    status: str
    risk_score: int
    briefing_id: str
    agent_run_ids: dict
