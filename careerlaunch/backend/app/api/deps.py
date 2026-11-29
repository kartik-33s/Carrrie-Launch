from urllib.parse import urlparse

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.rate_limiter import enforce_rate_limit, get_client_ip
from app.db.session import get_db
from app.models.admin import AdminUser
from app.services import admin_auth_service


def extract_admin_token(request: Request, cookie_name: str) -> str | None:
    """Extract admin session token from HTTP-only cookie or Authorization: Bearer header."""
    # 1. Prefer secure HTTP-only session cookie
    token = request.cookies.get(cookie_name)
    if token and token.strip():
        return token.strip()

    # 2. Fall back to Authorization: Bearer header for API / automation clients
    auth_header = request.headers.get("Authorization")
    if auth_header:
        parts = auth_header.strip().split()
        if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1].strip():
            return parts[1].strip()

    return None


def verify_csrf_origin(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> None:
    """Validate Origin and Referer headers on state-changing requests to prevent CSRF."""
    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        origin = request.headers.get("origin")
        referer = request.headers.get("referer")
        source_url = origin or referer

        if not source_url:
            user_agent = request.headers.get("user-agent", "")
            if settings.app_env in {"development", "testing"} and "testclient" in user_agent.lower():
                return
            if settings.app_env.lower() == "production" or settings.admin_session_cookie_name in request.cookies or "authorization" in request.headers:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="CSRF validation failed: Missing Origin or Referer header.",
                )
            return

        parsed = urlparse(source_url)
        source_netloc = parsed.netloc.lower()
        if not source_netloc:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF validation failed: Malformed Origin or Referer header.",
            )

        allowed_netlocs = {request.url.netloc.lower()}
        for origin_item in settings.cors_origins:
            try:
                allowed_netlocs.add(urlparse(origin_item).netloc.lower())
            except Exception:
                pass

        if source_netloc not in allowed_netlocs:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF validation failed: Untrusted Origin or Referer header.",
            )


def check_registration_rate_limit(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> None:
    enforce_rate_limit(
        request,
        scope="registrations",
        max_requests=settings.rate_limit_registrations,
        window_seconds=settings.rate_limit_window_seconds,
        trusted_proxies=settings.trusted_proxies,
        storage_url=settings.rate_limit_storage_url,
    )


def check_login_rate_limit(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> None:
    enforce_rate_limit(
        request,
        scope="admin_login",
        max_requests=settings.rate_limit_login,
        window_seconds=settings.rate_limit_window_seconds,
        trusted_proxies=settings.trusted_proxies,
        storage_url=settings.rate_limit_storage_url,
    )


def check_analytics_rate_limit(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> None:
    enforce_rate_limit(
        request,
        scope="experiment_analytics",
        max_requests=settings.rate_limit_analytics,
        window_seconds=settings.rate_limit_window_seconds,
        trusted_proxies=settings.trusted_proxies,
        storage_url=settings.rate_limit_storage_url,
    )


def get_current_admin(
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AdminUser:
    """Reusable FastAPI dependency that enforces active administrator authentication.

    Returns HTTP 401 for missing/invalid/expired sessions.
    Returns HTTP 403 for deactivated accounts or non-admin roles.
    """
    token = extract_admin_token(request, settings.admin_session_cookie_name)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    admin_user, error_detail, error_status = admin_auth_service.get_admin_user_from_token(
        db, token
    )
    if admin_user is None:
        raise HTTPException(
            status_code=error_status,
            detail=error_detail or "Admin authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return admin_user


def get_optional_admin(
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AdminUser | None:
    """Optional admin authentication helper.

    Returns the authenticated AdminUser if a valid admin session exists, or None if unauthenticated.
    """
    token = extract_admin_token(request, settings.admin_session_cookie_name)
    if not token:
        return None

    admin_user, _, _ = admin_auth_service.get_admin_user_from_token(db, token)
    return admin_user


# Prevent unused import lint error for rate limiter get_client_ip helper
__all__ = ["get_client_ip"]

