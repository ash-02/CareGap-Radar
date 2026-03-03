from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class MessageResponse(BaseModel):
    message: str


class AuditLogResponse(BaseModel):
    id: str
    action: str
    actor_user_id: str | None
    entity_type: str
    entity_id: str
    metadata_json: dict
    created_at: datetime

    class Config:
        from_attributes = True


class AgentRunResponse(BaseModel):
    id: str
    agent_name: str
    input_json: dict
    output_json: dict
    tools_used: list
    trace_json: dict
    related_entity_type: str
    related_entity_id: str
    created_at: datetime

    class Config:
        from_attributes = True
