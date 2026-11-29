import math
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.internship import Internship
from app.models.registration import Registration
from app.models.user import User
from app.schemas.admin import AdminOverviewResponse, AdminRegistrationItem


def get_admin_overview(db: Session) -> AdminOverviewResponse:
    total_internships = db.execute(select(func.count(Internship.id))).scalar_one()
    active_internships = db.execute(
        select(func.count(Internship.id)).where(Internship.is_active.is_(True))
    ).scalar_one()
    total_registrations = db.execute(select(func.count(Registration.id))).scalar_one()
    total_users = db.execute(select(func.count(User.id))).scalar_one()

    return AdminOverviewResponse(
        total_internships=total_internships,
        active_internships=active_internships,
        total_registrations=total_registrations,
        total_users=total_users,
    )


def list_admin_registrations(
    db: Session, *, limit: int = 50
) -> list[AdminRegistrationItem]:
    registrations = (
        db.execute(
            select(Registration)
            .options(joinedload(Registration.user), joinedload(Registration.internship))
            .order_by(Registration.created_at.desc(), Registration.id.desc())
            .limit(limit)
        )
        .scalars()
        .all()
    )

    return [
        AdminRegistrationItem(
            id=reg.id,
            user_id=reg.user.id,
            full_name=reg.user.full_name,
            email=reg.user.email,
            college=reg.user.college,
            course=reg.user.course,
            graduation_year=reg.user.graduation_year,
            skills=reg.user.skills,
            internship_id=reg.internship_id,
            internship_title=reg.internship.title if reg.internship else None,
            company_name=reg.internship.company if reg.internship else None,
            experiment_identity=reg.experiment_identity,
            created_at=reg.created_at,
        )
        for reg in registrations
    ]


def list_admin_registrations_paginated(
    db: Session, *, page: int = 1, page_size: int = 50
) -> dict[str, Any]:
    page = max(1, page)
    page_size = max(1, min(100, page_size))
    offset = (page - 1) * page_size

    total_count = db.execute(select(func.count(Registration.id))).scalar_one()
    total_pages = math.ceil(total_count / page_size) if total_count > 0 else 1

    registrations = (
        db.execute(
            select(Registration)
            .options(joinedload(Registration.user), joinedload(Registration.internship))
            .order_by(Registration.created_at.desc(), Registration.id.desc())
            .offset(offset)
            .limit(page_size)
        )
        .scalars()
        .all()
    )

    items = [
        AdminRegistrationItem(
            id=reg.id,
            user_id=reg.user.id,
            full_name=reg.user.full_name,
            email=reg.user.email,
            college=reg.user.college,
            course=reg.user.course,
            graduation_year=reg.user.graduation_year,
            skills=reg.user.skills,
            internship_id=reg.internship_id,
            internship_title=reg.internship.title if reg.internship else None,
            company_name=reg.internship.company if reg.internship else None,
            experiment_identity=reg.experiment_identity,
            created_at=reg.created_at,
        )
        for reg in registrations
    ]

    return {
        "items": items,
        "total_count": total_count,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "current_page": page,
    }
