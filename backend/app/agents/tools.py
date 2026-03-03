from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.ai_briefing import AIBriefing
from app.models.alert import Alert
from app.models.observation import Observation
from app.models.policy import Policy
from app.services.policies import get_active_policy
from app.services.risk import apply_policy_gate, score_risk

METRICS = ("sleep_hours", "resting_hr", "hrv", "steps")


def fetch_patient_observations(db: Session, patient_id: str, start_date: date, end_date: date) -> list[Observation]:
    return (
        db.query(Observation)
        .filter(Observation.patient_id == patient_id, Observation.observed_on >= start_date, Observation.observed_on <= end_date)
        .order_by(Observation.observed_on.asc())
        .all()
    )


def compute_baselines(observations: list[Observation], baseline_window: int = 7) -> dict:
    grouped: dict[str, list[float]] = defaultdict(list)
    for observation in observations:
        grouped[observation.metric].append(observation.value)

    baselines = {}
    for metric in METRICS:
        values = grouped.get(metric, [])[-baseline_window:]
        baselines[metric] = round(sum(values) / len(values), 2) if values else None
    return baselines


def compute_anomalies(current_day: dict[str, float | None], baselines: dict[str, float | None]) -> tuple[list[str], dict]:
    triggered_signals: list[str] = []
    thresholds = {
        "sleep_drop": None if baselines["sleep_hours"] is None else round(baselines["sleep_hours"] * 0.70, 2),
        "resting_hr_spike": None if baselines["resting_hr"] is None else round(baselines["resting_hr"] + 10, 2),
        "steps_drop": None if baselines["steps"] is None else round(baselines["steps"] * 0.60, 2),
        "hrv_drop": None if baselines["hrv"] is None else round(baselines["hrv"] * 0.75, 2),
    }
    deltas = {}

    sleep_value = current_day.get("sleep_hours")
    if sleep_value is not None and thresholds["sleep_drop"] is not None:
        deltas["sleep_hours"] = round(sleep_value - baselines["sleep_hours"], 2)
        if sleep_value <= thresholds["sleep_drop"]:
            triggered_signals.append("sleep_drop")

    rhr_value = current_day.get("resting_hr")
    if rhr_value is not None and thresholds["resting_hr_spike"] is not None:
        deltas["resting_hr"] = round(rhr_value - baselines["resting_hr"], 2)
        if rhr_value >= thresholds["resting_hr_spike"]:
            triggered_signals.append("resting_hr_spike")

    steps_value = current_day.get("steps")
    if steps_value is not None and thresholds["steps_drop"] is not None:
        deltas["steps"] = round(steps_value - baselines["steps"], 2)
        if steps_value <= thresholds["steps_drop"]:
            triggered_signals.append("steps_drop")

    hrv_value = current_day.get("hrv")
    if hrv_value is not None and thresholds["hrv_drop"] is not None:
        deltas["hrv"] = round(hrv_value - baselines["hrv"], 2)
        if hrv_value <= thresholds["hrv_drop"]:
            triggered_signals.append("hrv_drop")

    return triggered_signals, {"thresholds": thresholds, "deltas": deltas}


def load_policy(db: Session) -> Policy:
    return get_active_policy(db)


def create_or_update_alert(
    db: Session,
    *,
    patient_id: str,
    index_date: date,
    alert_type: str,
    features_json: dict,
    risk_score: int,
    status: str,
    escalation_flag: bool,
) -> Alert:
    alert = (
        db.query(Alert)
        .filter(Alert.patient_id == patient_id, Alert.index_date == index_date, Alert.alert_type == alert_type)
        .first()
    )
    if alert:
        alert.features_json = features_json
        alert.risk_score = risk_score
        alert.status = status
        alert.escalation_flag = escalation_flag
    else:
        alert = Alert(
            patient_id=patient_id,
            index_date=index_date,
            alert_type=alert_type,
            features_json=features_json,
            risk_score=risk_score,
            status=status,
            escalation_flag=escalation_flag,
        )
        db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


def build_prompt(alert: Alert, features: dict, policy: dict) -> str:
    return (
        "You are generating a clinician-safe care gap briefing.\n"
        f"Alert type: {alert.alert_type}\n"
        f"Risk score: {alert.risk_score}\n"
        f"Triggered signals: {', '.join(features.get('triggered_signals', [])) or 'none'}\n"
        f"Current values: {features.get('current_values', {})}\n"
        f"Baselines: {features.get('baselines', {})}\n"
        f"Policy block phrases: {policy.get('block_phrases', [])}\n"
        "Use observational language only. Do not diagnose, prescribe, or instruct the patient."
    )


def template_briefing(features: dict) -> str:
    triggered = features.get("triggered_signals", [])
    current = features.get("current_values", {})
    baselines = features.get("baselines", {})
    bullet_lines = []
    for signal in triggered:
        if signal == "sleep_drop":
            bullet_lines.append(f"Sleep hours declined to {current.get('sleep_hours')} from a 7-day baseline of {baselines.get('sleep_hours')}.")
        if signal == "resting_hr_spike":
            bullet_lines.append(f"Resting heart rate increased to {current.get('resting_hr')} from a baseline of {baselines.get('resting_hr')}.")
        if signal == "steps_drop":
            bullet_lines.append(f"Steps decreased to {current.get('steps')} from a baseline of {baselines.get('steps')}.")
        if signal == "hrv_drop":
            bullet_lines.append(f"HRV decreased to {current.get('hrv')} from a baseline of {baselines.get('hrv')}.")
    joined = " ".join(bullet_lines) if bullet_lines else "No material signal shift was detected."
    return f"Observed wearable trends warrant clinician review. {joined} This summary is informational only and requires human interpretation."


def safety_filter(text: str, block_phrases: list[str]) -> tuple[str, list[dict]]:
    filtered_text = text
    safety_flags: list[dict] = []
    for phrase in block_phrases:
        lower_text = filtered_text.lower()
        if phrase.lower() in lower_text:
            safety_flags.append({"phrase": phrase, "action": "redacted"})
            filtered_text = filtered_text.replace(phrase, "[redacted]")
            filtered_text = filtered_text.replace(phrase.title(), "[redacted]")
    disclaimer = " Clinician review is required before any follow-up action."
    if disclaimer.strip() not in filtered_text:
        filtered_text = f"{filtered_text.strip()}{disclaimer}"
    return filtered_text, safety_flags


def store_briefing(
    db: Session,
    *,
    alert_id: str,
    briefing_text: str,
    safety_flags: list[dict],
    model_name: str,
    prompt_version: str,
    fallback_used: bool,
) -> AIBriefing:
    briefing = AIBriefing(
        alert_id=alert_id,
        briefing_text=briefing_text,
        safety_flags=safety_flags,
        model_name=model_name,
        prompt_version=prompt_version,
        fallback_used=fallback_used,
    )
    db.add(briefing)
    db.commit()
    db.refresh(briefing)
    return briefing


def repeated_alerts_in_window(db: Session, patient_id: str, index_date: date, days: int = 14) -> int:
    start_date = index_date - timedelta(days=days)
    return (
        db.query(func.count(Alert.id))
        .filter(Alert.patient_id == patient_id, Alert.index_date >= start_date, Alert.index_date < index_date)
        .scalar()
        or 0
    )


__all__ = [
    "METRICS",
    "apply_policy_gate",
    "build_prompt",
    "compute_anomalies",
    "compute_baselines",
    "create_or_update_alert",
    "fetch_patient_observations",
    "load_policy",
    "repeated_alerts_in_window",
    "safety_filter",
    "score_risk",
    "store_briefing",
    "template_briefing",
]
