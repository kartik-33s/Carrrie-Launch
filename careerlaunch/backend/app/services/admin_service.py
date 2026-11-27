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
