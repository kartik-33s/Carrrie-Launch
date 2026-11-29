from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.db.session import check_database_connection
from app.schemas.health import HealthResponse

router = APIRouter(tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Service health check",
    description="Returns service metadata and live PostgreSQL connectivity status.",
)
def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    db_status = check_database_connection()
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        environment=settings.app_env,
        version=settings.app_version,
        database=db_status,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.get(
    "/health/liveness",
    summary="Service liveness check",
    description="Returns HTTP 200 indicating FastAPI process liveness.",
)
def liveness_check() -> dict[str, str]:
    return {"status": "alive"}


@router.get(
    "/health/readiness",
    summary="Service readiness check",
    description="Returns HTTP 200 when PostgreSQL is connected, or HTTP 503 when unreachable.",
)
def readiness_check() -> dict[str, str]:
    db_status = check_database_connection()
    if db_status == "connected":
        return {"status": "ready", "database": db_status}
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={"status": "unready", "database": db_status},
    )
