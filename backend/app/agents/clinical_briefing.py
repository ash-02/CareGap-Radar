from __future__ import annotations

from fastapi import HTTPException, status

from app.agents.base import AgentContext, BaseAgent
from app.agents.tools import build_prompt, load_policy, safety_filter, store_briefing, template_briefing
from app.core.config import settings
from app.models.alert import Alert
from app.services.agent_runs import record_agent_run
from app.services.audit import log_audit_event


class ClinicalBriefingAgent(BaseAgent):
    agent_name = "clinical-briefing"

    def _call_llm(self, prompt: str) -> tuple[str, str, bool]:
        if settings.llm_provider != "anthropic" or not settings.anthropic_api_key:
            return template_briefing({}), "deterministic-template", True

        from anthropic import Anthropic

        client = Anthropic(api_key=settings.anthropic_api_key)
        response = client.messages.create(
            model=settings.model_name,
            max_tokens=700,
            messages=[{"role": "user", "content": prompt}],
        )
        text_blocks = [block.text for block in response.content if getattr(block, "type", None) == "text" and getattr(block, "text", None)]
        text = "\n".join(text_blocks).strip()
        if not text:
            return template_briefing({}), settings.model_name, True
        return text, settings.model_name, False

    def execute(self, *, alert_id: str) -> dict:
        tools_used = ["build_prompt", "call_llm", "safety_filter", "store_briefing"]
        alert = self.context.db.query(Alert).filter(Alert.id == alert_id).first()
        if not alert:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")

        policy = load_policy(self.context.db)
        prompt = build_prompt(alert, alert.features_json, policy.policy_json)
        fallback_used = False
        model_used = "deterministic-template"
        generated_text = template_briefing(alert.features_json)
        if settings.llm_provider == "anthropic" and settings.anthropic_api_key:
            try:
                generated_text, model_used, fallback_used = self._call_llm(prompt)
                if fallback_used:
                    generated_text = template_briefing(alert.features_json)
            except Exception:
                generated_text = template_briefing(alert.features_json)
                fallback_used = True
                model_used = "deterministic-template"
        filtered_text, safety_flags = safety_filter(generated_text, policy.policy_json.get("block_phrases", []))
        briefing = store_briefing(
            self.context.db,
            alert_id=alert.id,
            briefing_text=filtered_text,
            safety_flags=safety_flags,
            model_name=model_used,
            prompt_version="v1",
            fallback_used=fallback_used or model_used == "deterministic-template",
        )
        output_json = {
            "ai_briefing_id": briefing.id,
            "briefing_text": briefing.briefing_text,
            "safety_flags": briefing.safety_flags,
        }
        trace_json = {
            "model_used": model_used,
            "prompt_version": "v1",
            "blocked_phrases_hit": safety_flags,
            "fallback_used": briefing.fallback_used,
            "prompt_logged": policy.policy_json.get("log_prompts", True),
        }
        if policy.policy_json.get("log_prompts", True):
            trace_json["prompt"] = prompt
        run = record_agent_run(
            self.context.db,
            agent_name=self.agent_name,
            input_json={"alert_id": alert.id},
            output_json=output_json,
            tools_used=tools_used,
            trace_json=trace_json,
            related_entity_type="alert",
            related_entity_id=alert.id,
            actor_user_id=self.context.actor.id if self.context.actor else None,
        )
        log_audit_event(
            self.context.db,
            action="GENERATE_BRIEFING",
            entity_type="briefing",
            entity_id=briefing.id,
            actor_user_id=self.context.actor.id if self.context.actor else None,
            metadata_json={"alert_id": alert.id, "fallback_used": briefing.fallback_used},
        )
        output_json["agent_run_id"] = run.id
        return output_json
