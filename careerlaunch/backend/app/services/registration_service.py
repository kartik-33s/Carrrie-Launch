from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.internship import Internship
from app.models.registration import Registration
from app.models.user import User
from app.schemas.registration import RegistrationCreate


def create_registration(db: Session, payload: RegistrationCreate) -> Registration:
    existing_user = db.execute(
        select(User).where(func.lower(User.email) == payload.email)
    ).scalar_one_or_none()

    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student registration with this email address already exists.",
        )

    internship: Internship | None = None
    if payload.internship_id is not None:
        internship = db.execute(
            select(Internship).where(Internship.id == payload.internship_id)
        ).scalar_one_or_none()

        if internship is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Internship with id {payload.internship_id} was not found.",
            )

        if not internship.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This internship is currently inactive and cannot accept registrations.",
            )

    try:
        user = User(
            full_name=payload.full_name,
            email=payload.email,
            college=payload.college,
            course=payload.course,
            graduation_year=payload.graduation_year,
            skills=payload.skills,
        )
        db.add(user)
        db.flush()

        registration = Registration(
            user_id=user.id,
            internship_id=internship.id if internship else None,
            experiment_identity=payload.experiment_identity,
        )
        db.add(registration)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student registration with this email address already exists.",
        ) from exc

    saved_registration = db.execute(
        select(Registration)
        .options(joinedload(Registration.user), joinedload(Registration.internship))
        .where(Registration.id == registration.id)
    ).scalar_one()

    return saved_registration
