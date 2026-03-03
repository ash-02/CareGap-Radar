from __future__ import annotations

from collections import Counter
from datetime import date, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.alert import Alert
from app.models.decision import Decision


def get_monitoring_metrics(db: Session) -> dict:
    total_alerts = db.query(func.count(Alert.id)).scalar() or 0
    avg_risk = float(db.query(func.avg(Alert.risk_score)).scalar() or 0.0)

    per_day = []
    for offset in range(13, -1, -1):
        day = date.today() - timedelta(days=offset)
        count = db.query(func.count(Alert.id)).filter(Alert.index_date == day).scalar() or 0
        per_day.append({"date": day.isoformat(), "count": count})

    decisions = db.query(Decision).all()
    approval_count = sum(1 for decision in decisions if decision.decision == "approve")
    reject_count = sum(1 for decision in decisions if decision.decision == "reject")
    total_decisions = len(decisions)
    false_positive_feedback_count = sum(
        1 for decision in decisions if decision.decision == "reject" and "false" in decision.reason.lower()
    )
    counts_by_type = dict(Counter(alert_type for (alert_type,) in db.query(Alert.alert_type).all()))
    counts_by_status = dict(Counter(status for (status,) in db.query(Alert.status).all()))

    return {
        "total_alerts": total_alerts,
        "per_day_alert_rate_14d": per_day,
        "approval_rate": round((approval_count / total_decisions) if total_decisions else 0.0, 2),
        "reject_rate": round((reject_count / total_decisions) if total_decisions else 0.0, 2),
        "avg_risk": round(avg_risk, 2),
        "counts_by_type": counts_by_type,
        "counts_by_status": counts_by_status,
        "false_positive_feedback_count": false_positive_feedback_count,
    }
