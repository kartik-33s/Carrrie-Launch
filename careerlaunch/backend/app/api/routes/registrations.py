from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import check_registration_rate_limit, verify_csrf_origin
from app.db.session import get_db
from app.schemas.registration import RegistrationCreate, RegistrationResponse
from app.services import registration_service

router = APIRouter(prefix="/registrations", tags=["Registrations"])


@router.post(
    "",
    response_model=RegistrationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit student registration",
    description="Register a student profile and optionally associate it with an active internship. Rate limited and CSRF protected.",
    dependencies=[Depends(check_registration_rate_limit), Depends(verify_csrf_origin)],
    responses={
        400: {"description": "Selected internship is inactive"},
        403: {"description": "CSRF validation failed"},
        404: {"description": "Selected internship not found"},
        409: {"description": "Duplicate email registration"},
        422: {"description": "Validation error"},
        429: {"description": "Rate limit exceeded"},
    },
)
def create_registration(
    payload: RegistrationCreate,
    db: Session = Depends(get_db),
) -> RegistrationResponse:
    registration = registration_service.create_registration(db, payload)
    return RegistrationResponse.model_validate(registration)
