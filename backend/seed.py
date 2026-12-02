import os
from sqlalchemy import select
from sqlalchemy.orm import Session
from .models import User
from .security import hash_password


def seed_admin(db: Session) -> None:
    username = os.getenv("INITIAL_ADMIN_USERNAME", "").strip()
    password = os.getenv("INITIAL_ADMIN_PASSWORD", "")
    if not username or not password:
        return
    if len(password) < 12:
        raise RuntimeError("INITIAL_ADMIN_PASSWORD must be at least 12 characters.")
    existing = db.scalar(select(User).where(User.username == username))
    if existing:
        return
    db.add(User(
        username=username,
        full_name="System Administrator",
        employee_id="ADMIN-001",
        role="admin",
        password_hash=hash_password(password),
        is_active=True,
    ))
    db.commit()
