from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.agents.base import AgentContext
from app.agents.clinical_briefing import ClinicalBriefingAgent
from app.agents.signal_analysis import SignalAnalysisAgent
from app.agents.triage_governance import TriageGovernanceAgent
from app.auth.dependencies import require_roles
from app.core.database import get_db
from app.models.user import User
from app.schemas.agents import (
    ClinicalBriefingRequest,
    ClinicalBriefingResponse,
    SignalAnalysisRequest,
    SignalAnalysisResponse,
    TriageGovernanceRequest,
    TriageGovernanceResponse,
)

router = APIRouter(prefix="/agents", tags=["agents"])


@router.post("/signal-analysis", response_model=SignalAnalysisResponse)
def signal_analysis(
    payload: SignalAnalysisRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "clinician", "reviewer")),
) -> SignalAnalysisResponse:
    result = SignalAnalysisAgent(AgentContext(db=db, actor=current_user)).execute(
        patient_id=payload.patient_id,
        index_date=payload.index_date,
    )
    return SignalAnalysisResponse(**result)


@router.post("/triage-governance", response_model=TriageGovernanceResponse)
def triage_governance(
    payload: TriageGovernanceRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "clinician", "reviewer")),
) -> TriageGovernanceResponse:
    result = TriageGovernanceAgent(AgentContext(db=db, actor=current_user)).execute(
        patient_id=payload.patient_id,
        index_date=payload.index_date,
        features_json=payload.features_json,
    )
    return TriageGovernanceResponse(**result)


@router.post("/clinical-briefing", response_model=ClinicalBriefingResponse)
def clinical_briefing(
    payload: ClinicalBriefingRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "clinician", "reviewer")),
) -> ClinicalBriefingResponse:
    result = ClinicalBriefingAgent(AgentContext(db=db, actor=current_user)).execute(alert_id=payload.alert_id)
    return ClinicalBriefingResponse(**result)

