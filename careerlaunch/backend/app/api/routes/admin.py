from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import (
    check_login_rate_limit,
    extract_admin_token,
    get_client_ip,
    get_current_admin,
    verify_csrf_origin,
)
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models.admin import AdminUser
from app.schemas.admin import (
    AdminOverviewResponse,
    AdminRegistrationsPaginatedResponse,
)
from app.schemas.admin_auth import (
    AdminLoginRequest,
    AdminLoginResponse,
    AdminLogoutResponse,
    AdminMeResponse,
    AdminUserResponse,
)
from app.services import admin_auth_service, admin_service

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.post(
    "/login",
    response_model=AdminLoginResponse,
    status_code=status.HTTP_200_OK,
    summary="Administrator login",
    description="Authenticate an administrator with username/email and password. Rate limited and CSRF validated.",
    dependencies=[Depends(verify_csrf_origin), Depends(check_login_rate_limit)],
    responses={
        401: {"description": "Invalid credentials or inactive account"},
        403: {"description": "CSRF validation failed"},
        422: {"description": "Validation error"},
        429: {"description": "Rate limit exceeded"},
    },
)
def admin_login(
    payload: AdminLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AdminLoginResponse:
    admin = admin_auth_service.authenticate_admin(
        db,
        username_or_email=payload.username_or_email,
        password=payload.password,
    )
    if admin is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username, email, or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Extract client IP and user agent for session audit tracking
    client_ip = get_client_ip(request, trusted_proxies=settings.trusted_proxies)
    user_agent = request.headers.get("user-agent")

    session, raw_token = admin_auth_service.create_admin_session(
        db,
        admin_user=admin,
        expire_hours=settings.admin_session_expire_hours,
        ip_address=client_ip,
        user_agent=user_agent,
    )

    # Automatically enable secure cookie in production or when running over HTTPS
    is_secure_cookie = (
        settings.admin_session_cookie_secure
        or settings.app_env.lower() == "production"
        or request.url.scheme == "https"
    )
    samesite_policy = (
        "none" if is_secure_cookie and settings.admin_session_cookie_samesite.lower() == "none"
        else settings.admin_session_cookie_samesite
    )

    max_age_seconds = settings.admin_session_expire_hours * 3600
    response.set_cookie(
        key=settings.admin_session_cookie_name,
        value=raw_token,
        max_age=max_age_seconds,
        httponly=True,
        samesite=samesite_policy,
        secure=is_secure_cookie,
        path="/",
    )

    return AdminLoginResponse(
        success=True,
        admin=AdminUserResponse.model_validate(admin),
        session_expires_at=session.expires_at,
        detail="Login successful",
    )


@router.post(
    "/logout",
    response_model=AdminLogoutResponse,
    status_code=status.HTTP_200_OK,
    summary="Administrator logout",
    description="Revoke the current admin session and clear the session cookie.",
    dependencies=[Depends(verify_csrf_origin)],
)
def admin_logout(
    request: Request,
    response: Response,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AdminLogoutResponse:
    token = extract_admin_token(request, settings.admin_session_cookie_name)
    if token:
        admin_auth_service.revoke_admin_session(db, token)

    is_secure_cookie = (
        settings.admin_session_cookie_secure
        or settings.app_env.lower() == "production"
        or request.url.scheme == "https"
    )
    samesite_policy = (
        "none" if is_secure_cookie and settings.admin_session_cookie_samesite.lower() == "none"
        else settings.admin_session_cookie_samesite
    )

    response.delete_cookie(
        key=settings.admin_session_cookie_name,
        path="/",
        samesite=samesite_policy,
        secure=is_secure_cookie,
        httponly=True,
    )

    return AdminLogoutResponse(success=True, detail="Logged out successfully")


@router.get(
    "/me",
    response_model=AdminMeResponse,
    status_code=status.HTTP_200_OK,
    summary="Current authenticated administrator",
    description="Retrieve profile information for the currently authenticated administrator.",
    responses={
        401: {"description": "Unauthenticated or expired session"},
        403: {"description": "Unauthorized access"},
    },
)
def get_current_admin_profile(
    current_admin: AdminUser = Depends(get_current_admin),
) -> AdminMeResponse:
    return AdminMeResponse(admin=AdminUserResponse.model_validate(current_admin))


@router.get(
    "/overview",
    response_model=AdminOverviewResponse,
    status_code=status.HTTP_200_OK,
    summary="Admin overview metrics",
    description="Retrieve aggregate counts for internships, registrations, and registered users. Requires administrator authentication.",
    responses={
        401: {"description": "Unauthenticated or expired session"},
        403: {"description": "Unauthorized access"},
    },
)
def get_admin_overview(
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminOverviewResponse:
    return admin_service.get_admin_overview(db)


@router.get(
    "/registrations",
    response_model=AdminRegistrationsPaginatedResponse,
    status_code=status.HTTP_200_OK,
    summary="List paginated student registrations",
    description="Retrieve paginated student registrations with total counts and pagination metadata. Requires administrator authentication.",
    responses={
        401: {"description": "Unauthenticated or expired session"},
        403: {"description": "Unauthorized access"},
    },
)
def get_admin_registrations(
    page: int = Query(default=1, ge=1, description="Page number starting from 1"),
    page_size: int = Query(default=50, ge=1, le=100, description="Items per page (maximum 100)"),
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminRegistrationsPaginatedResponse:
    result = admin_service.list_admin_registrations_paginated(db, page=page, page_size=page_size)
    return AdminRegistrationsPaginatedResponse.model_validate(result)
