from functools import lru_cache
import json
from typing import Annotated, Any

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy.engine import URL


class Settings(BaseSettings):
    """Application and database settings loaded from environment variables."""

    app_name: str = "CareerLaunch API"
    app_env: str = "development"
    app_version: str = "0.1.0"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    cors_origins: Annotated[list[str], NoDecode] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    database_url: str = ""
    postgres_host: str = "localhost"
    postgres_port: int = 5432
    postgres_db: str = "careerlaunch"
    postgres_user: str = ""
    postgres_password: str = ""
    sql_echo: bool = False

    # Flagsmith Cloud Management API (server-side only; never expose to client)
    flagsmith_api_base_url: str = "https://api.flagsmith.com/api/v1"
    flagsmith_api_token: str = ""
    flagsmith_environment_key: str = ""
    flagsmith_experiment_id: int | None = None

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return []
            if stripped.startswith("["):
                try:
                    parsed = json.loads(stripped)
                    if isinstance(parsed, list):
                        return [str(origin).strip() for origin in parsed if str(origin).strip()]
                except json.JSONDecodeError:
                    pass
            return [origin.strip() for origin in stripped.split(",") if origin.strip()]
        return value

    @field_validator("flagsmith_experiment_id", mode="before")
    @classmethod
    def parse_optional_experiment_id(cls, value: Any) -> int | None:
        if value is None:
            return None
        if isinstance(value, str):
            stripped = value.strip()
            return int(stripped) if stripped else None
        return value

    def build_database_url(self) -> str | URL:
        """Return configured DATABASE_URL or build one safely from discrete PG env vars."""
        if self.database_url.strip():
            return self.database_url.strip()

        if self.postgres_user.strip() and self.postgres_db.strip():
            return URL.create(
                drivername="postgresql+psycopg2",
                username=self.postgres_user.strip(),
                password=self.postgres_password or None,
                host=self.postgres_host.strip() or "localhost",
                port=self.postgres_port,
                database=self.postgres_db.strip(),
            )

        return ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
