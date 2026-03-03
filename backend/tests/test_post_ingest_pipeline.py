from datetime import date, timedelta

from app.core.security import get_password_hash
from app.models.agent_run import AgentRun
from app.models.ai_briefing import AIBriefing
from app.models.alert import Alert
from app.models.observation import Observation
from app.models.patient import Patient
from app.models.policy import Policy
from app.models.user import User
from app.services.post_ingest import run_post_ingest_pipelines


def test_post_ingest_runs_pipeline_for_latest_patient_date(db_session):
    user = User(email="admin@caregap.local", full_name="Admin", role="admin", password_hash=get_password_hash("password"))
    patient = Patient(external_id="PAT-001", full_name="Pipeline Patient", metadata_json={})
    policy = Policy(
        name="Default",
        version=1,
        is_active=True,
        policy_json={
            "require_human_approval_if_risk_score_gte": 70,
            "block_phrases": [],
            "log_prompts": True,
        },
    )
    db_session.add_all([user, patient, policy])
    db_session.commit()
    db_session.refresh(user)
    db_session.refresh(patient)

    start_date = date(2026, 2, 24)
    observations = []
    for day_offset in range(8):
        observed_on = start_date + timedelta(days=day_offset)
        values = {
            "sleep_hours": 7.0,
            "resting_hr": 60.0,
            "hrv": 42.0,
            "steps": 8000.0,
        }
        if day_offset == 7:
            values = {
                "sleep_hours": 4.2,
                "resting_hr": 74.0,
                "hrv": 29.0,
                "steps": 3400.0,
            }
        for metric, value in values.items():
            observations.append(Observation(patient_id=patient.id, metric=metric, value=value, observed_on=observed_on))

    db_session.add_all(observations)
    db_session.commit()

    result = run_post_ingest_pipelines(
        db_session,
        actor=user,
        pipeline_candidates=[
            {"patient_id": patient.id, "index_date": "2026-03-02"},
            {"patient_id": patient.id, "index_date": "2026-03-03"},
        ],
    )

    assert result["pipeline_runs_triggered"] == 1
    assert result["alerts_generated"] == 1
    assert result["pipeline_failures"] == 0
    assert db_session.query(Alert).count() == 1
    assert db_session.query(AIBriefing).count() == 1
    assert db_session.query(AgentRun).count() == 3
