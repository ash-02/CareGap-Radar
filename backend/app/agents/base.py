from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.user import User


class AgentContext:
    def __init__(self, db: Session, actor: User | None = None):
        self.db = db
        self.actor = actor


class BaseAgent:
    agent_name = "base-agent"

    def __init__(self, context: AgentContext):
        self.context = context
