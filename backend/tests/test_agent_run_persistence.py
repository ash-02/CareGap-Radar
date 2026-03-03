from datetime import date

from app.agents.base import AgentContext
from app.agents.triage_governance import TriageGovernanceAgent
from app.core.security import get_password_hash
from app.models.agent_run import AgentRun
from app.models.audit_log import AuditLog
from app.models.patient import Patient
from app.models.policy import Policy
from app.models.user import User


def test_triage_agent_persists_agent_run_and_audit_log(db_session):
    user = User(email="tester@caregap.local", full_name="Tester", role="admin", password_hash=get_password_hash("password"))
    patient = Patient(external_id="PAT-001", full_name="Test Patient", metadata_json={})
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

    context = AgentContext(db=db_session, actor=user)
    result = TriageGovernanceAgent(context).execute(
        patient_id=patient.id,
        index_date=date(2025, 3, 1),
        features_json={"triggered_signals": ["sleep_drop", "resting_hr_spike"], "baselines": {}, "current_values": {}},
    )

    assert result["status"] == "open"
    assert result["risk_score"] == 55
    assert db_session.query(AgentRun).count() == 1
    assert db_session.query(AuditLog).count() >= 2
