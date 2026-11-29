from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError, SQLAlchemyError

from app.api.router import api_router
from app.core.config import Settings, get_settings
from app.db.session import DatabaseNotConfiguredError, get_engine, get_session_factory
from app.services.admin_auth_service import ensure_initial_admin

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(application: FastAPI):
    settings = getattr(application.state, "settings", None) or get_settings()
    if settings.initial_admin_password.strip():
        session_factory = get_session_factory()
        if session_factory is not None:
            try:
                with session_factory() as db:
                    ensure_initial_admin(db, settings)
            except Exception as exc:
                logger.warning("Could not initialize initial admin on startup: %s", exc)
    yield
    engine = get_engine()
    if engine is not None:
        engine.dispose()


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings or get_settings()
    is_production = resolved_settings.app_env == "production"

    application = FastAPI(
        title=resolved_settings.app_name,
        version=resolved_settings.app_version,
        description="Backend API for CareerLaunch — Internship Discovery Platform.",
        docs_url=None if is_production else "/docs",
        redoc_url=None if is_production else "/redoc",
        openapi_url=None if is_production else "/openapi.json",
        lifespan=lifespan,
    )
    application.state.settings = resolved_settings

    application.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "Accept"],
    )

    @application.exception_handler(DatabaseNotConfiguredError)
    async def handle_db_not_configured(
        _request: Request, exc: DatabaseNotConfiguredError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"detail": str(exc)},
        )

    @application.exception_handler(OperationalError)
    async def handle_operational_error(
        _request: Request, exc: OperationalError
    ) -> JSONResponse:
        logger.warning("Database connection unavailable: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"detail": "Database service is currently unavailable. Please try again shortly."},
        )

    @application.exception_handler(SQLAlchemyError)
    async def handle_sqlalchemy_error(
        _request: Request, exc: SQLAlchemyError
    ) -> JSONResponse:
        logger.exception("Database operation failed: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "A database error occurred while processing your request."},
        )

    application.include_router(api_router, prefix="/api")

    return application


app = create_app()
