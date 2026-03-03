from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class PolicyResponse(BaseModel):
    id: str
    name: str
    version: int
    is_active: bool
    policy_json: dict
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class PolicyUpdateRequest(BaseModel):
    name: str
    policy_json: dict
