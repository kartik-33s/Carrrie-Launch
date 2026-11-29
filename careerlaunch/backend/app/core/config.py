from functools import lru_cache
import ipaddress
import json
from pathlib import Path
from typing import Annotated, Any
from urllib.parse import urlparse

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy.engine import URL

BACKEND_DIR = Path(__file__).resolve().parents[2]
LOOPBACK_HOSTNAMES = {"localhost", "127.0.0.1", "::1", "[::1]", "0.0.0.0"}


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

    # Managed Cloud SQL (Auth Proxy Unix socket or TCP host)
    sql_host: str = ""
    sql_db_name: str = ""
    sql_user: str = ""
    sql_password: str = ""
    sql_admin_user: str = ""
    sql_admin_password: str = ""
    sql_sslmode: str = ""

    # Flagsmith Cloud Management API (server-side only; never expose to client)
    flagsmith_api_base_url: str = "https://api.flagsmith.com/api/v1"
    flagsmith_api_token: str = ""
    flagsmith_environment_key: str = ""
    flagsmith_experiment_id: int | None = None

    # Admin Authentication & Sessions
    admin_session_cookie_name: str = "careerlaunch_admin_session"
    admin_session_expire_hours: int = 12
    admin_session_cookie_secure: bool = False
    admin_session_cookie_samesite: str = "lax"
    initial_admin_username: str = "admin"
    initial_admin_email: str = "admin@careerlaunch.com"
    initial_admin_password: str = ""

    # Rate Limiting & Proxy Trust Settings
    rate_limit_registrations: int = 20
    rate_limit_login: int = 10
    rate_limit_analytics: int = 60
    rate_limit_window_seconds: int = 60
    rate_limit_storage_url: str = ""
    trusted_proxies: Annotated[list[str], NoDecode] = ["127.0.0.1", "::1"]

    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_DIR / ".env"), ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("app_env", mode="before")
    @classmethod
    def validate_app_env(cls, value: str) -> str:
        cleaned = str(value).strip().lower()
        allowed = {"development", "testing", "production"}
        if cleaned not in allowed:
            raise ValueError(f"Invalid APP_ENV '{value}'. Must be one of {sorted(allowed)}.")
        return cleaned

    @field_validator("cors_origins", "trusted_proxies", mode="before")
    @classmethod
    def parse_string_list(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return []
            if stripped.startswith("["):
                try:
                    parsed = json.loads(stripped)
                    if isinstance(parsed, list):
                        return [str(item).strip() for item in parsed if str(item).strip()]
                except json.JSONDecodeError:
                    pass
            return [item.strip() for item in stripped.split(",") if item.strip()]
        return value

    @field_validator("trusted_proxies", mode="after")
    @classmethod
    def validate_trusted_proxies(cls, proxies: list[str]) -> list[str]:
        for entry in proxies:
            if entry == "*":
                raise ValueError("Wildcard '*' is not permitted in TRUSTED_PROXIES.")
            try:
                ipaddress.ip_network(entry, strict=False)
            except ValueError as exc:
                raise ValueError(
                    f"Invalid TRUSTED_PROXIES entry '{entry}': must be an IP address or CIDR block."
                ) from exc
        return proxies

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        if self.app_env == "production":
            if not self.cors_origins:
                raise ValueError(
                    "Explicit CORS_ORIGINS must be configured when APP_ENV=production."
                )
            for origin in self.cors_origins:
                normalized = origin.strip().lower()
                if "*" in normalized:
                    raise ValueError(
                        "Wildcard CORS origins (such as '*') are strictly prohibited in production."
                    )
                parsed = urlparse(normalized)
                if parsed.scheme not in {"http", "https"} or not parsed.netloc:
                    raise ValueError(
                        f"CORS origin '{origin}' must be a valid http:// or https:// URL in production."
                    )
                hostname = (parsed.hostname or "").lower()
                if hostname in LOOPBACK_HOSTNAMES:
                    raise ValueError(
                        f"Local loopback CORS origin '{origin}' is prohibited in production."
                    )
        return self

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
        """Return Cloud SQL URL, configured DATABASE_URL, or discrete PostgreSQL URL."""
        if self.sql_host.strip() and self.sql_db_name.strip() and self.sql_user.strip():
            query_params: dict[str, str] = {}
            if self.sql_sslmode.strip():
                query_params["sslmode"] = self.sql_sslmode.strip()
            elif not self.sql_host.strip().startswith("/"):
                query_params["sslmode"] = "prefer"

            return URL.create(
                drivername="postgresql+psycopg2",
                username=self.sql_user.strip(),
                password=self.sql_password or None,
                host=self.sql_host.strip(),
                database=self.sql_db_name.strip(),
                query=query_params if query_params else None,
            )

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

    def build_admin_database_url(self) -> str | URL:
        """Return privileged admin database URL for Alembic schema migrations."""
        if self.sql_host.strip() and self.sql_db_name.strip() and self.sql_admin_user.strip():
            query_params: dict[str, str] = {}
            if self.sql_sslmode.strip():
                query_params["sslmode"] = self.sql_sslmode.strip()
            elif not self.sql_host.strip().startswith("/"):
                query_params["sslmode"] = "prefer"

            return URL.create(
                drivername="postgresql+psycopg2",
                username=self.sql_admin_user.strip(),
                password=self.sql_admin_password or None,
                host=self.sql_host.strip(),
                database=self.sql_db_name.strip(),
                query=query_params if query_params else None,
            )

        return self.build_database_url()


@lru_cache
def get_settings() -> Settings:
    return Settings()
