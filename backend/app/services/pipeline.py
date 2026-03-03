from __future__ import annotations

from sqlalchemy.orm import Session

from app.agents.base import AgentContext
from app.agents.clinical_briefing import ClinicalBriefingAgent
from app.agents.signal_analysis import SignalAnalysisAgent
from app.agents.triage_governance import TriageGovernanceAgent
from app.models.user import User
from app.services.agent_runs import relate_agent_run
from app.services.audit import log_audit_event


def run_caregap_pipeline(db: Session, *, patient_id: str, index_date, actor: User) -> dict:
    context = AgentContext(db=db, actor=actor)
    signal_result = SignalAnalysisAgent(context).execute(patient_id=patient_id, index_date=index_date)
    triage_result = TriageGovernanceAgent(context).execute(
        patient_id=patient_id,
        index_date=index_date,
        features_json=signal_result["features_json"],
    )
    relate_agent_run(db, agent_run_id=signal_result["agent_run_id"], related_entity_type="alert", related_entity_id=triage_result["alert_id"])
    briefing_result = ClinicalBriefingAgent(context).execute(alert_id=triage_result["alert_id"])

    log_audit_event(
        db,
        action="RUN_CAREGAP",
        entity_type="patient",
        entity_id=patient_id,
        actor_user_id=actor.id,
        metadata_json={"index_date": index_date.isoformat(), "alert_id": triage_result["alert_id"]},
    )

    return {
        "patient_id": patient_id,
        "alert_id": triage_result["alert_id"],
        "status": triage_result["status"],
        "risk_score": triage_result["risk_score"],
        "briefing_id": briefing_result["ai_briefing_id"],
        "agent_run_ids": {
            "signal_analysis": signal_result["agent_run_id"],
            "triage_governance": triage_result["agent_run_id"],
            "clinical_briefing": briefing_result["agent_run_id"],
        },
    }
