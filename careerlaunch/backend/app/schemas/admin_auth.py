from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class AdminLoginRequest(BaseModel):
    username_or_email: str = Field(
        ...,
        min_length=3,
        max_length=255,
        description="Administrator username or registered email address",
    )
    password: str = Field(
        ...,
        min_length=6,
        max_length=128,
        description="Administrator password",
    )

    @field_validator("username_or_email")
    @classmethod
    def clean_username_or_email(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Username or email must be at least 3 characters.")
        return cleaned


class AdminUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    last_login_at: datetime | None = None


class AdminLoginResponse(BaseModel):
    success: bool = True
    admin: AdminUserResponse
    session_expires_at: datetime
    detail: str = "Login successful"


class AdminLogoutResponse(BaseModel):
    success: bool = True
    detail: str = "Logged out successfully"


class AdminMeResponse(BaseModel):
    admin: AdminUserResponse
