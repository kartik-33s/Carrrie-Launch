from fastapi import HTTPException, status
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session

from app.models.internship import Internship


def list_internships(
    db: Session,
    *,
    search: str | None = None,
    location: str | None = None,
    category: str | None = None,
    internship_type: str | None = None,
    include_inactive: bool = False,
) -> list[Internship]:
    stmt = select(Internship)

    if not include_inactive:
        stmt = stmt.where(Internship.is_active.is_(True))

    if location and location.strip():
        stmt = stmt.where(func.lower(Internship.location) == location.strip().lower())

    if category and category.strip():
        stmt = stmt.where(func.lower(Internship.category) == category.strip().lower())

    if internship_type and internship_type.strip():
        stmt = stmt.where(
            func.lower(Internship.internship_type) == internship_type.strip().lower()
        )

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        dialect_name = db.bind.dialect.name if db.bind is not None else "postgresql"
        skills_expr = (
            func.array_to_string(Internship.required_skills, ",")
            if dialect_name == "postgresql"
            else cast(Internship.required_skills, String)
        )
        stmt = stmt.where(
            or_(
                Internship.title.ilike(pattern),
                Internship.company.ilike(pattern),
                Internship.description.ilike(pattern),
                skills_expr.ilike(pattern),
            )
        )

    stmt = stmt.order_by(Internship.created_at.desc(), Internship.id.desc())
    return list(db.execute(stmt).scalars().all())


def get_internship_by_id(db: Session, internship_id: int) -> Internship:
    internship = db.execute(
        select(Internship).where(Internship.id == internship_id)
    ).scalar_one_or_none()

    if internship is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Internship with id {internship_id} was not found.",
        )

    return internship
