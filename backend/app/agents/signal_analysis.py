from __future__ import annotations

from collections import defaultdict
from datetime import timedelta

from fastapi import HTTPException, status

from app.agents.base import AgentContext, BaseAgent
from app.agents.tools import METRICS, compute_anomalies, compute_baselines, fetch_patient_observations
from app.services.agent_runs import record_agent_run


class SignalAnalysisAgent(BaseAgent):
    agent_name = "signal-analysis"

    def execute(self, *, patient_id: str, index_date) -> dict:
        baseline_start = index_date - timedelta(days=7)
        baseline_end = index_date - timedelta(days=1)
        tools_used = ["fetch_patient_observations", "compute_baselines", "compute_anomalies"]

        baseline_observations = fetch_patient_observations(self.context.db, patient_id, baseline_start, baseline_end)
        current_observations = fetch_patient_observations(self.context.db, patient_id, index_date, index_date)
        if not current_observations:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No observations found for index date")

        current_day = defaultdict(lambda: None)
        for observation in current_observations:
            current_day[observation.metric] = observation.value

        baselines = compute_baselines(baseline_observations)
        triggered_signals, anomaly_details = compute_anomalies(current_day, baselines)
        data_completeness = len([metric for metric in METRICS if current_day.get(metric) is not None]) / len(METRICS)
        confidence = round(min(1.0, 0.4 + (0.2 * len(triggered_signals)) + (0.4 * data_completeness)), 2)
        features_json = {
            "index_date": index_date.isoformat(),
            "baselines": baselines,
            "current_values": dict(current_day),
            "deltas": anomaly_details["deltas"],
            "triggered_signals": triggered_signals,
            "confidence_score": confidence,
        }
        recommended = ["multi_signal"] if len(triggered_signals) >= 2 else triggered_signals[:1]
        trace_json = {
            "baseline_window_days": 7,
            "thresholds_applied": anomaly_details["thresholds"],
            "signals_triggered": triggered_signals,
            "confidence_reasoning": {
                "data_completeness": data_completeness,
                "trigger_count": len(triggered_signals),
            },
        }
        output_json = {
            "features_json": features_json,
            "recommended_alert_candidates": recommended,
        }
        run = record_agent_run(
            self.context.db,
            agent_name=self.agent_name,
            input_json={"patient_id": patient_id, "index_date": index_date.isoformat()},
            output_json=output_json,
            tools_used=tools_used,
            trace_json=trace_json,
            related_entity_type="patient",
            related_entity_id=patient_id,
            actor_user_id=self.context.actor.id if self.context.actor else None,
        )
        output_json["agent_run_id"] = run.id
        return output_json
