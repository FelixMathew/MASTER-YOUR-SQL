from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models.app_models import User
from app.schemas.user import LoginRequest, RegisterRequest, UserProfile, UserSettingsUpdate

router = APIRouter(prefix="/auth", tags=["auth"])


def _to_profile(user: User) -> UserProfile:
    return UserProfile(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        is_guest=user.is_guest,
        preferred_language=user.preferred_language,
        preferred_theme=user.preferred_theme,
        editor_font_size=user.editor_font_size,
    )


@router.post("/register")
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.username == payload.username.strip().lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username is already taken.")

    user = User(
        username=payload.username.strip().lower(),
        email=payload.email.strip().lower() if payload.email else None,
        display_name=payload.display_name.strip(),
        password_hash=hash_password(payload.password),
        is_guest=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(str(user.id))
    return {"access_token": token, "token_type": "bearer", "user": _to_profile(user)}


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username.strip().lower()).first()
    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password.")
    token = create_access_token(str(user.id))
    return {"access_token": token, "token_type": "bearer", "user": _to_profile(user)}


@router.get("/me", response_model=UserProfile)
def get_me(user: User = Depends(get_current_user)):
    return _to_profile(user)


@router.patch("/settings", response_model=UserProfile)
def update_settings(
    payload: UserSettingsUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.display_name is not None and payload.display_name.strip():
        user.display_name = payload.display_name.strip()[:120]
    if payload.preferred_language in ("en", "en_ta"):
        user.preferred_language = payload.preferred_language
    if payload.preferred_theme in ("light", "dark"):
        user.preferred_theme = payload.preferred_theme
    if payload.editor_font_size is not None and 11 <= payload.editor_font_size <= 22:
        user.editor_font_size = payload.editor_font_size
    db.commit()
    db.refresh(user)
    return _to_profile(user)
