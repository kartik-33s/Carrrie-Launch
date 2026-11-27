from datetime import datetime

from pydantic import BaseModel, ConfigDict


class InternshipResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    company: str
    location: str
    description: str
    required_skills: list[str]
    category: str
    internship_type: str
    duration: str
    is_active: bool
    created_at: datetime


class InternshipListResponse(BaseModel):
    items: list[InternshipResponse]
    total: int
