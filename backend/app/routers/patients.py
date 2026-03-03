from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth.dependencies import require_roles
from app.core.database import get_db
from app.models.alert import Alert
from app.models.observation import Observation
from app.models.patient import Patient
from app.models.user import User
from app.schemas.patients import MetricSeries, ObservationPoint, PatientResponse, PatientTimelineResponse
from app.services.audit import log_audit_event
from app.services.pipeline import run_caregap_pipeline

router = APIRouter(tags=["patients"])
PATIENT_READ_ROLES = ("admin", "clinician", "reviewer", "compliance")


@router.get("/patients", response_model=list[PatientResponse])
def list_patients(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*PATIENT_READ_ROLES)),
) -> list[PatientResponse]:
    patients = db.query(Patient).order_by(Patient.full_name.asc()).all()
    return [PatientResponse.model_validate(patient) for patient in patients]


@router.get("/patients/{patient_id}", response_model=PatientResponse)
def get_patient(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*PATIENT_READ_ROLES)),
) -> PatientResponse:
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
    log_audit_event(db, action="VIEW_PATIENT", entity_type="patient", entity_id=patient_id, actor_user_id=current_user.id)
    return PatientResponse.model_validate(patient)


@router.get("/patients/{patient_id}/timeline", response_model=PatientTimelineResponse)
def patient_timeline(
    patient_id: str,
    from_date: date = Query(alias="from"),
    to_date: date = Query(alias="to"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*PATIENT_READ_ROLES)),
) -> PatientTimelineResponse:
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
    observations = (
        db.query(Observation)
        .filter(Observation.patient_id == patient_id, Observation.observed_on >= from_date, Observation.observed_on <= to_date)
        .order_by(Observation.observed_on.asc())
        .all()
    )
    alerts = (
        db.query(Alert)
        .filter(Alert.patient_id == patient_id)
        .order_by(Alert.created_at.desc())
        .limit(10)
        .all()
    )
    by_metric: dict[str, list[ObservationPoint]] = {}
    for observation in observations:
        by_metric.setdefault(observation.metric, []).append(ObservationPoint(date=observation.observed_on, value=observation.value))
    log_audit_event(
        db,
        action="VIEW_PATIENT",
        entity_type="patient",
        entity_id=patient_id,
        actor_user_id=current_user.id,
        metadata_json={"from": from_date.isoformat(), "to": to_date.isoformat()},
    )
    return PatientTimelineResponse(
        patient=PatientResponse.model_validate(patient),
        series=[MetricSeries(metric=metric, points=points) for metric, points in by_metric.items()],
        alerts=[
            {"id": alert.id, "status": alert.status, "risk_score": alert.risk_score, "alert_type": alert.alert_type, "index_date": alert.index_date.isoformat()}
            for alert in alerts
        ],
    )


@router.post("/patients/{patient_id}/run-caregap")
def run_caregap(
    patient_id: str,
    date: date,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "clinician", "reviewer")),
) -> dict:
    return run_caregap_pipeline(db, patient_id=patient_id, index_date=date, actor=current_user)
