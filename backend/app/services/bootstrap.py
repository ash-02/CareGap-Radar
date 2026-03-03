from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.security import get_password_hash
from app.models.user import User
from app.services.policies import ensure_default_policy

DEFAULT_USERS = [
    ("admin@caregap.local", "Admin User", "admin", "admin123"),
    ("clinician@caregap.local", "Clinician User", "clinician", "clinician123"),
    ("reviewer@caregap.local", "Reviewer User", "reviewer", "reviewer123"),
    ("compliance@caregap.local", "Compliance User", "compliance", "compliance123"),
]


def bootstrap_defaults(db: Session) -> None:
    ensure_default_policy(db)
    for email, full_name, role, password in DEFAULT_USERS:
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            continue
        db.add(User(email=email, full_name=full_name, role=role, password_hash=get_password_hash(password)))
    db.commit()
