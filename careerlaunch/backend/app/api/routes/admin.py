from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.admin import AdminOverviewResponse, AdminRegistrationItem
from app.services import admin_service

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get(
    "/overview",
    response_model=AdminOverviewResponse,
    status_code=status.HTTP_200_OK,
    summary="Admin overview metrics",
    description="Retrieve aggregate counts for internships, registrations, and registered users.",
)
def get_admin_overview(db: Session = Depends(get_db)) -> AdminOverviewResponse:
    return admin_service.get_admin_overview(db)


@router.get(
    "/registrations",
    response_model=list[AdminRegistrationItem],
    status_code=status.HTTP_200_OK,
    summary="List recent student registrations",
    description="Retrieve recent student registrations joined with user and optional internship details.",
)
def get_admin_registrations(
    limit: int = Query(default=50, ge=1, le=200, description="Maximum number of registrations to return"),
    db: Session = Depends(get_db),
) -> list[AdminRegistrationItem]:
    return admin_service.list_admin_registrations(db, limit=limit)
