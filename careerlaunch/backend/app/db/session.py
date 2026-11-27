from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings


class DatabaseNotConfiguredError(RuntimeError):
    """Raised when database credentials/URL have not been provided in environment variables."""


@lru_cache
def get_engine() -> Engine | None:
    settings = get_settings()
    db_url = settings.build_database_url()
    if not db_url:
        return None

    return create_engine(
        db_url,
        echo=settings.sql_echo,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
    )


def get_session_factory() -> sessionmaker[Session] | None:
    engine = get_engine()
    if engine is None:
        return None
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency providing a scoped SQLAlchemy session."""
    session_factory = get_session_factory()
    if session_factory is None:
        raise DatabaseNotConfiguredError(
            "Database is not configured. Set DATABASE_URL or POSTGRES_* variables in .env."
        )

    db = session_factory()
    try:
        yield db
    except SQLAlchemyError:
        db.rollback()
        raise
    finally:
        db.close()


def check_database_connection() -> str:
    """Return 'connected', 'unconfigured', or 'unreachable' for health reporting."""
    engine = get_engine()
    if engine is None:
        return "unconfigured"

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return "connected"
    except SQLAlchemyError:
        return "unreachable"
