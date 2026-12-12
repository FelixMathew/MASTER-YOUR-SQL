import re
from typing import Optional
from fastapi import Depends, Header
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.app_models import User, utcnow


def get_current_user(
    authorization: Optional[str] = Header(default=None),
    x_guest_id: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    """
    Resolve authenticated local user via JWT Bearer token, or persistent guest user
    via X-Guest-Id header (falling back to 'guest_local' for single-user local usage).
    """
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        sub = decode_access_token(token)
        if sub and sub.isdigit():
            user = db.query(User).filter(User.id == int(sub)).first()
            if user:
                user.last_active_at = utcnow()
                db.commit()
                return user

    raw_guest = re.sub(r"[^a-zA-Z0-9_-]", "", (x_guest_id or "guest_local"))[:40]
    guest_username = f"guest_{raw_guest}" if not raw_guest.startswith("guest_") else raw_guest
    user = db.query(User).filter(User.username == guest_username).first()
    if not user:
        stmt = (
            pg_insert(User)
            .values(
                username=guest_username,
                display_name="Guest Learner",
                is_guest=True,
                preferred_language="en",
                preferred_theme="light",
                editor_font_size=14,
            )
            .on_conflict_do_nothing(index_elements=["username"])
        )
        db.execute(stmt)
        db.commit()
        user = db.query(User).filter(User.username == guest_username).first()
    else:
        user.last_active_at = utcnow()
        db.commit()
    return user


def workspace_key_for_user(user: User) -> str:
    return f"u{user.id}"
