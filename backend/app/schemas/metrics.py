from __future__ import annotations

from pydantic import BaseModel


class MetricsResponse(BaseModel):
    total_alerts: int
    per_day_alert_rate_14d: list[dict]
    approval_rate: float
    reject_rate: float
    avg_risk: float
    counts_by_type: dict
    counts_by_status: dict
    false_positive_feedback_count: int
