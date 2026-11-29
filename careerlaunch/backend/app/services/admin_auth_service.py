from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import Settings
from app.core.security import (
    generate_session_token,
    hash_password,
    hash_session_token,
    validate_password_complexity,
    verify_password,
)
from app.models.admin import AdminSession, AdminUser


def authenticate_admin(
    db: Session,
    *,
    username_or_email: str,
    password: str,
) -> AdminUser | None:
    """Validate credentials and return active AdminUser, or None if invalid."""
    normalized = username_or_email.strip().lower()
    if not normalized or not password:
        return None

    admin = db.execute(
        select(AdminUser).where(
            (func.lower(AdminUser.username) == normalized)
            | (func.lower(AdminUser.email) == normalized)
        )
    ).scalar_one_or_none()

    if admin is None or not admin.is_active:
        return None

    if not verify_password(password, admin.hashed_password):
        return None

    admin.last_login_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(admin)
    return admin


def create_admin_session(
    db: Session,
    *,
    admin_user: AdminUser,
    expire_hours: int = 12,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> tuple[AdminSession, str]:
    """Create a persistent server-side admin session with hashed token.

    Revokes any prior active sessions for this admin user to protect against
    session fixation and multi-device accumulation.
    """
    existing_active = db.execute(
        select(AdminSession).where(
            AdminSession.admin_user_id == admin_user.id,
            AdminSession.is_revoked.is_(False),
        )
    ).scalars().all()
    for active_sess in existing_active:
        active_sess.is_revoked = True

    raw_token = generate_session_token()
    token_hash = hash_session_token(raw_token)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=expire_hours)

    session = AdminSession(
        admin_user_id=admin_user.id,
        session_token_hash=token_hash,
        expires_at=expires_at,
        is_revoked=False,
        ip_address=ip_address[:100] if ip_address else None,
        user_agent=user_agent[:500] if user_agent else None,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session, raw_token


def get_admin_user_from_token(
    db: Session,
    token: str,
) -> tuple[AdminUser | None, str | None, int]:
    """Validate session token and return (AdminUser, error_detail, http_status_code).

    Returns (admin_user, None, 200) on success.
    Returns (None, error_detail, 401) for unauthenticated / invalid / expired.
    Returns (None, error_detail, 403) for authenticated non-admin / disabled accounts.
    """
    cleaned_token = token.strip()
    if not cleaned_token:
        return None, "Admin authentication required.", 401

    token_hash = hash_session_token(cleaned_token)
    session = db.execute(
        select(AdminSession)
        .options(joinedload(AdminSession.admin_user))
        .where(AdminSession.session_token_hash == token_hash)
    ).scalar_one_or_none()

    if session is None:
        return None, "Admin session is invalid or expired.", 401

    if session.is_revoked:
        return None, "Admin session has been revoked. Please log in again.", 401

    # Ensure timezone-aware comparison
    expires_at = session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at <= datetime.now(timezone.utc):
        return None, "Admin session has expired. Please log in again.", 401

    admin = session.admin_user
    if admin is None:
        return None, "Administrator account associated with session not found.", 401

    if not admin.is_active:
        return None, "Administrator account has been deactivated.", 403

    if admin.role != "admin":
        return None, "Administrator privileges required.", 403

    return admin, None, 200


def revoke_admin_session(db: Session, token: str) -> bool:
    """Revoke an active admin session by token."""
    cleaned = token.strip()
    if not cleaned:
        return False

    token_hash = hash_session_token(cleaned)
    session = db.execute(
        select(AdminSession).where(AdminSession.session_token_hash == token_hash)
    ).scalar_one_or_none()

    if session is None:
        return False

    session.is_revoked = True
    db.commit()
    return True


def create_admin_user(
    db: Session,
    *,
    username: str,
    email: str,
    password: str,
    full_name: str,
    role: str = "admin",
) -> AdminUser:
    """Create a new AdminUser with hashed password."""
    cleaned_username = username.strip()
    cleaned_email = email.strip().lower()

    existing = db.execute(
        select(AdminUser).where(
            (func.lower(AdminUser.username) == cleaned_username.lower())
            | (func.lower(AdminUser.email) == cleaned_email)
        )
    ).scalar_one_or_none()

    if existing is not None:
        return existing

    is_valid, error_msg = validate_password_complexity(password)
    if not is_valid:
        raise ValueError(error_msg or "Password does not meet complexity requirements.")

    admin = AdminUser(
        username=cleaned_username,
        email=cleaned_email,
        hashed_password=hash_password(password),
        full_name=full_name.strip(),
        role=role,
        is_active=True,
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return admin


def ensure_initial_admin(db: Session, settings: Settings) -> AdminUser | None:
    """Bootstrap initial admin if credentials are provided in settings."""
    password = settings.initial_admin_password.strip()
    if not password:
        return None

    return create_admin_user(
        db,
        username=settings.initial_admin_username,
        email=settings.initial_admin_email,
        password=password,
        full_name="CareerLaunch Administrator",
        role="admin",
    )
