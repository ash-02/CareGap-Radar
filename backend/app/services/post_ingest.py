from __future__ import annotations

from datetime import date

from sqlalchemy.orm import Session

from app.models.user import User
from app.services.pipeline import run_caregap_pipeline


def _normalize_candidates(pipeline_candidates: list[dict]) -> dict[str, date]:
    latest_by_patient: dict[str, date] = {}
    for candidate in pipeline_candidates:
        patient_id = str(candidate["patient_id"])
        index_date = candidate["index_date"]
        normalized_date = date.fromisoformat(index_date) if isinstance(index_date, str) else index_date
        current_latest = latest_by_patient.get(patient_id)
        if current_latest is None or normalized_date > current_latest:
            latest_by_patient[patient_id] = normalized_date
    return latest_by_patient


def run_post_ingest_pipelines(db: Session, *, actor: User, pipeline_candidates: list[dict]) -> dict:
    latest_by_patient = _normalize_candidates(pipeline_candidates)
    successful_runs: list[dict] = []
    failed_runs: list[dict] = []

    for patient_id, index_date in sorted(latest_by_patient.items(), key=lambda item: (item[1], item[0])):
        try:
            result = run_caregap_pipeline(db, patient_id=patient_id, index_date=index_date, actor=actor)
            successful_runs.append(
                {
                    "patient_id": patient_id,
                    "index_date": index_date.isoformat(),
                    "alert_id": result["alert_id"],
                    "status": result["status"],
                    "risk_score": result["risk_score"],
                }
            )
        except Exception as exc:  # pragma: no cover - defensive path
            db.rollback()
            detail = getattr(exc, "detail", str(exc))
            failed_runs.append({"patient_id": patient_id, "index_date": index_date.isoformat(), "error": str(detail)})

    return {
        "pipeline_runs_triggered": len(successful_runs),
        "alerts_generated": len(successful_runs),
        "pipeline_failures": len(failed_runs),
        "successful_runs": successful_runs,
        "failed_runs": failed_runs,
    }
