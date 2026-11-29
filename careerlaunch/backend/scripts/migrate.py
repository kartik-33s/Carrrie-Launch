#!/usr/bin/env python3
"""Safe pre-start Alembic migration runner with PostgreSQL advisory locking.

Prevents concurrent container replicas from executing conflicting schema migrations
simultaneously and only applies forward migrations (`upgrade head`), preserving all
existing database tables and student records.
"""

from __future__ import annotations

import logging
import os
from pathlib import Path
import sys
import time

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("careerlaunch.migrate")

# Arbitrary deterministic 64-bit signed integer key for CareerLaunch schema migrations
MIGRATION_ADVISORY_LOCK_ID = 84291037


def wait_for_database(
    database_url: object,
    *,
    timeout_seconds: int = 60,
    poll_interval_seconds: float = 2.0,
) -> None:
    """Wait until the database accepts connections before running migrations."""
    deadline = time.monotonic() + max(1, timeout_seconds)
    last_error: Exception | None = None

    while time.monotonic() < deadline:
        engine = create_engine(database_url, pool_pre_ping=True)
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
            logger.info("Database connection verified.")
            return
        except SQLAlchemyError as exc:
            last_error = exc
            logger.info("Waiting for database readiness...")
            time.sleep(poll_interval_seconds)
        finally:
            engine.dispose()

    raise RuntimeError(
        f"Database did not become ready within {timeout_seconds}s."
    ) from last_error


def _grant_app_user_privileges(engine: object, app_user: str) -> None:
    """Ensure the least-privilege Cloud SQL runtime user can read/write migrated tables."""
    cleaned_user = app_user.strip()
    if not cleaned_user:
        return
    quoted_user = '"' + cleaned_user.replace('"', '""') + '"'
    with engine.begin() as conn:  # type: ignore[attr-defined]
        conn.execute(text(f"GRANT USAGE ON SCHEMA public TO {quoted_user}"))
        conn.execute(
            text(f"GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {quoted_user}")
        )
        conn.execute(
            text(f"GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {quoted_user}")
        )
    logger.info("Verified runtime DML privileges on schema public for SQL_USER.")


def run_safe_migrations(
    *,
    alembic_ini_path: Path | None = None,
    timeout_seconds: int = 60,
) -> None:
    """Acquire an advisory lock (on PostgreSQL) and run `alembic upgrade head`."""
    settings = get_settings()
    build_admin = getattr(settings, "build_admin_database_url", None)
    database_url = build_admin() if callable(build_admin) else settings.build_database_url()
    if not database_url:
        raise RuntimeError(
            "Database is not configured. Set SQL_*, DATABASE_URL, or POSTGRES_* environment variables."
        )

    wait_for_database(database_url, timeout_seconds=timeout_seconds)

    resolved_ini = alembic_ini_path or (BACKEND_DIR / "alembic.ini")
    alembic_cfg = Config(str(resolved_ini))
    alembic_cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))

    engine = create_engine(database_url, pool_pre_ping=True)
    try:
        is_postgres = engine.dialect.name == "postgresql"
        if is_postgres:
            logger.info(
                "Acquiring PostgreSQL advisory lock (%d) for migrations...",
                MIGRATION_ADVISORY_LOCK_ID,
            )
            with engine.connect() as lock_conn:
                lock_conn = lock_conn.execution_options(isolation_level="AUTOCOMMIT")
                lock_conn.execute(
                    text("SELECT pg_advisory_lock(:lock_id)"),
                    {"lock_id": MIGRATION_ADVISORY_LOCK_ID},
                )
                try:
                    logger.info("Running Alembic forward migrations (`upgrade head`)...")
                    command.upgrade(alembic_cfg, "head")
                    sql_user = getattr(settings, "sql_user", "")
                    sql_admin = getattr(settings, "sql_admin_user", "")
                    if sql_user and sql_user.strip() != sql_admin.strip():
                        _grant_app_user_privileges(engine, sql_user)
                    logger.info("Alembic migrations completed successfully.")
                finally:
                    lock_conn.execute(
                        text("SELECT pg_advisory_unlock(:lock_id)"),
                        {"lock_id": MIGRATION_ADVISORY_LOCK_ID},
                    )
                    logger.info("Released PostgreSQL advisory lock.")
        else:
            logger.info(
                "Running Alembic forward migrations (`upgrade head`) on %s...",
                engine.dialect.name,
            )
            command.upgrade(alembic_cfg, "head")
            logger.info("Alembic migrations completed successfully.")
    finally:
        engine.dispose()


def main() -> None:
    timeout_seconds = int(os.getenv("MIGRATION_DB_WAIT_SECONDS", "60"))
    run_safe_migrations(timeout_seconds=timeout_seconds)


if __name__ == "__main__":
    main()
