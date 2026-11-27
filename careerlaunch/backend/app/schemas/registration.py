from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RegistrationCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150, description="Student full name")
    email: EmailStr = Field(..., description="Unique student email address")
    college: str = Field(..., min_length=2, max_length=200, description="College or university name")
    course: str = Field(..., min_length=2, max_length=150, description="Academic degree or course")
    graduation_year: int = Field(..., ge=2020, le=2035, description="Expected graduation year")
    skills: list[str] = Field(..., min_length=1, max_length=30, description="Student technical and domain skills")
    internship_id: int | None = Field(
        default=None,
        gt=0,
        description="Optional internship ID the student is applying to",
    )
    experiment_identity: str | None = Field(
        default=None,
        max_length=150,
        description="Optional client experiment identity for future experimentation",
    )

    @field_validator("full_name", "college", "course")
    @classmethod
    def validate_non_empty_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Must be at least 2 non-whitespace characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("skills")
    @classmethod
    def validate_skills(cls, value: list[str]) -> list[str]:
        normalized: list[str] = []
        seen: set[str] = set()
        for raw_skill in value:
            cleaned = raw_skill.strip()
            if not cleaned:
                continue
            if len(cleaned) > 100:
                raise ValueError("Each skill must be at most 100 characters.")
            key = cleaned.lower()
            if key not in seen:
                seen.add(key)
                normalized.append(cleaned)
        if not normalized:
            raise ValueError("At least one valid skill is required.")
        return normalized

    @field_validator("experiment_identity")
    @classmethod
    def clean_experiment_identity(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    college: str
    course: str
    graduation_year: int
    skills: list[str]
    created_at: datetime


class InternshipSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    company: str
    location: str
    internship_type: str
    duration: str


class RegistrationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    internship_id: int | None
    experiment_identity: str | None
    created_at: datetime
    user: UserSummary
    internship: InternshipSummary | None = None
