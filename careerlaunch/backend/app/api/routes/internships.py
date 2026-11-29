from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_optional_admin
from app.db.session import get_db
from app.models.admin import AdminUser
from app.schemas.internship import InternshipListResponse, InternshipResponse
from app.services import internship_service

router = APIRouter(prefix="/internships", tags=["Internships"])


@router.get(
    "",
    response_model=InternshipListResponse,
    status_code=status.HTTP_200_OK,
    summary="List internships",
    description="Retrieve active internships with optional search and location, category, and type filters.",
)
def get_internships(
    search: str | None = Query(default=None, max_length=120, description="Search title, company, description, or skills"),
    location: str | None = Query(default=None, max_length=120, description="Filter by location"),
    category: str | None = Query(default=None, max_length=100, description="Filter by category"),
    internship_type: str | None = Query(default=None, max_length=50, description="Filter by internship type (Remote, Hybrid, On-site)"),
    include_inactive: bool = Query(default=False, description="Include inactive internship listings (admin only)"),
    db: Session = Depends(get_db),
    admin: AdminUser | None = Depends(get_optional_admin),
) -> InternshipListResponse:
    if include_inactive and not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin authentication required to view inactive listings.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    items = internship_service.list_internships(
        db,
        search=search,
        location=location,
        category=category,
        internship_type=internship_type,
        include_inactive=include_inactive,
    )
    return InternshipListResponse(
        items=[InternshipResponse.model_validate(item) for item in items],
        total=len(items),
    )


@router.get(
    "/{internship_id}",
    response_model=InternshipResponse,
    status_code=status.HTTP_200_OK,
    summary="Get internship details",
    description="Retrieve a single internship listing by its numeric ID.",
    responses={404: {"description": "Internship not found"}},
)
def get_internship(
    internship_id: int = Path(..., gt=0, description="Internship numeric ID"),
    db: Session = Depends(get_db),
) -> InternshipResponse:
    internship = internship_service.get_internship_by_id(db, internship_id)
    return InternshipResponse.model_validate(internship)
