from __future__ import annotations

from app.agents.base import AgentContext, BaseAgent
from app.agents.tools import apply_policy_gate, create_or_update_alert, load_policy, repeated_alerts_in_window, score_risk
from app.services.agent_runs import record_agent_run
from app.services.audit import log_audit_event


class TriageGovernanceAgent(BaseAgent):
    agent_name = "triage-governance"

    def execute(self, *, patient_id: str, index_date, features_json: dict) -> dict:
        tools_used = ["load_policy", "score_risk", "create_or_update_alert", "apply_policy_gate"]
        policy = load_policy(self.context.db)
        triggered_signals = features_json.get("triggered_signals", [])
        risk_score, breakdown = score_risk(triggered_signals)
        threshold = policy.policy_json.get("require_human_approval_if_risk_score_gte", 70)
        status, rationale = apply_policy_gate(risk_score, threshold)
        repeated_alert_count = repeated_alerts_in_window(self.context.db, patient_id, index_date)
        escalation_flag = len(triggered_signals) >= 2 or repeated_alert_count > 0
        alert_type = "multi_signal" if len(triggered_signals) >= 2 else (triggered_signals[0] if triggered_signals else "informational")

        alert = create_or_update_alert(
            self.context.db,
            patient_id=patient_id,
            index_date=index_date,
            alert_type=alert_type,
            features_json=features_json,
            risk_score=risk_score,
            status=status,
            escalation_flag=escalation_flag,
        )
        output_json = {
            "alert_id": alert.id,
            "risk_score": risk_score,
            "status": status,
            "escalation_flag": escalation_flag,
        }
        trace_json = {
            "policy_snapshot": policy.policy_json,
            "policy_version": policy.version,
            "risk_scoring_breakdown": breakdown,
            "status_decision_rationale": rationale,
            "repeated_alert_count": repeated_alert_count,
            "alert_type": alert_type,
        }
        run = record_agent_run(
            self.context.db,
            agent_name=self.agent_name,
            input_json={"patient_id": patient_id, "index_date": index_date.isoformat(), "features_json": features_json},
            output_json=output_json,
            tools_used=tools_used,
            trace_json=trace_json,
            related_entity_type="alert",
            related_entity_id=alert.id,
            actor_user_id=self.context.actor.id if self.context.actor else None,
        )
        log_audit_event(
            self.context.db,
            action="GENERATE_ALERTS",
            entity_type="alert",
            entity_id=alert.id,
            actor_user_id=self.context.actor.id if self.context.actor else None,
            metadata_json={"risk_score": risk_score, "status": status},
        )
        output_json["agent_run_id"] = run.id
        return output_json
