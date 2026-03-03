from __future__ import annotations

from datetime import date, timedelta
from random import Random

from sqlalchemy.orm import Session

from app.models.observation import Observation
from app.models.patient import Patient

METRICS = ("sleep_hours", "resting_hr", "hrv", "steps")
PATTERN_SEQUENCE = [
    "high_risk_multi_signal",
    "high_risk_multi_signal",
    "moderate_sleep_drop",
    "moderate_hrv_drop",
    "moderate_rhr_spike",
    "normal",
    "normal",
    "normal",
    "false_positive_short_lived",
    "false_positive_rebound",
]


def _daily_values(rng: Random, baseline: dict[str, float], pattern: str, day_offset: int) -> dict[str, float]:
    values = {
        "sleep_hours": round(baseline["sleep_hours"] + rng.uniform(-0.4, 0.4), 2),
        "resting_hr": round(baseline["resting_hr"] + rng.uniform(-2.0, 2.0), 2),
        "hrv": round(baseline["hrv"] + rng.uniform(-3.0, 3.0), 2),
        "steps": round(baseline["steps"] + rng.uniform(-700, 700), 2),
    }

    if day_offset >= 27:
        if pattern == "high_risk_multi_signal":
            values["sleep_hours"] = round(baseline["sleep_hours"] * 0.58, 2)
            values["resting_hr"] = round(baseline["resting_hr"] + 14, 2)
            values["hrv"] = round(baseline["hrv"] * 0.68, 2)
            values["steps"] = round(baseline["steps"] * 0.45, 2)
        elif pattern == "moderate_sleep_drop":
            values["sleep_hours"] = round(baseline["sleep_hours"] * 0.66, 2)
        elif pattern == "moderate_hrv_drop":
            values["hrv"] = round(baseline["hrv"] * 0.7, 2)
        elif pattern == "moderate_rhr_spike":
            values["resting_hr"] = round(baseline["resting_hr"] + 11, 2)
        elif pattern == "false_positive_short_lived" and day_offset == 28:
            values["steps"] = round(baseline["steps"] * 0.52, 2)
            values["sleep_hours"] = round(baseline["sleep_hours"] * 0.69, 2)
        elif pattern == "false_positive_rebound":
            if day_offset == 27:
                values["resting_hr"] = round(baseline["resting_hr"] + 12, 2)
            if day_offset == 29:
                values["sleep_hours"] = round(baseline["sleep_hours"] * 0.95, 2)
                values["steps"] = round(baseline["steps"] * 1.05, 2)

    return values


def seed_synthetic_data(db: Session, *, days: int = 30) -> dict:
    start_date = date.today() - timedelta(days=days - 1)
    rng = Random(42)
    created_patients = 0
    created_observations = 0
    pipeline_candidates: list[dict[str, str]] = []

    for index, pattern in enumerate(PATTERN_SEQUENCE, start=1):
        external_id = f"CGR-{index:03d}"
        patient = db.query(Patient).filter(Patient.external_id == external_id).first()
        if not patient:
            patient = Patient(
                external_id=external_id,
                full_name=f"Synthetic Patient {index}",
                metadata_json={"pattern": pattern},
            )
            db.add(patient)
            db.commit()
            db.refresh(patient)
            created_patients += 1

        baseline = {
            "sleep_hours": 7.0 + (index % 3) * 0.3,
            "resting_hr": 58 + index,
            "hrv": 46 - (index % 4) * 2,
            "steps": 7800 + index * 180,
        }

        for day_offset in range(days):
            current_date = start_date + timedelta(days=day_offset)
            values = _daily_values(rng, baseline, pattern, day_offset)
            for metric in METRICS:
                existing = (
                    db.query(Observation)
                    .filter(
                        Observation.patient_id == patient.id,
                        Observation.metric == metric,
                        Observation.observed_on == current_date,
                    )
                    .first()
                )
                if existing:
                    continue
                db.add(
                    Observation(
                        patient_id=patient.id,
                        metric=metric,
                        value=float(values[metric]),
                        observed_on=current_date,
                    )
                )
                created_observations += 1
        db.commit()
        pipeline_candidates.append({"patient_id": patient.id, "index_date": (start_date + timedelta(days=days - 1)).isoformat()})

    return {
        "patients_created": created_patients,
        "observations_created": created_observations,
        "pipeline_candidates": pipeline_candidates,
    }
