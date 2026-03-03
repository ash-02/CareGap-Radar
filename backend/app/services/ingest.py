from __future__ import annotations

import csv
import io
from datetime import date

from sqlalchemy.orm import Session

from app.models.observation import Observation
from app.models.patient import Patient

CSV_METRICS = ("sleep_hours", "resting_hr", "hrv", "steps")


def ingest_csv_content(db: Session, csv_bytes: bytes) -> dict:
    decoded = csv_bytes.decode("utf-8")
    reader = csv.DictReader(io.StringIO(decoded))
    created_patients = 0
    upserted_observations = 0
    latest_by_patient: dict[str, date] = {}
    for row in reader:
        external_id = row["patient_external_id"]
        observed_on = date.fromisoformat(row["date"])
        patient = db.query(Patient).filter(Patient.external_id == external_id).first()
        if not patient:
            patient = Patient(external_id=external_id, full_name=f"Imported {external_id}", metadata_json={"source": "csv"})
            db.add(patient)
            db.commit()
            db.refresh(patient)
            created_patients += 1

        for metric in CSV_METRICS:
            value = float(row[metric])
            observation = (
                db.query(Observation)
                .filter(
                    Observation.patient_id == patient.id,
                    Observation.metric == metric,
                    Observation.observed_on == observed_on,
                )
                .first()
            )
            if observation:
                observation.value = value
            else:
                db.add(Observation(patient_id=patient.id, metric=metric, value=value, observed_on=observed_on))
            upserted_observations += 1
        db.commit()
        current_latest = latest_by_patient.get(patient.id)
        if current_latest is None or observed_on > current_latest:
            latest_by_patient[patient.id] = observed_on

    return {
        "patients_created": created_patients,
        "observations_upserted": upserted_observations,
        "pipeline_candidates": [{"patient_id": patient_id, "index_date": observed_on.isoformat()} for patient_id, observed_on in latest_by_patient.items()],
    }
