from datetime import datetime

from pydantic import BaseModel, EmailStr


class AdminOverviewResponse(BaseModel):
    total_internships: int
    active_internships: int
    total_registrations: int
    total_users: int


class AdminRegistrationItem(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: EmailStr
    college: str
    course: str
    graduation_year: int
    skills: list[str]
    internship_id: int | None
    internship_title: str | None
    company_name: str | None
    experiment_identity: str | None
    created_at: datetime


class AdminRegistrationsPaginatedResponse(BaseModel):
    items: list[AdminRegistrationItem]
    total_count: int
    total_pages: int
    has_next: bool
    current_page: int
