from fastapi import APIRouter, Depends, Query, status

from app.core.config import Settings, get_settings
from app.schemas.experiment_analytics import FlagsmithExperimentAnalyticsResponse
from app.services.experiment_analytics_service import get_flagsmith_experiment_analytics

router = APIRouter(prefix="/experiments", tags=["Experiments"])


@router.get(
    "/analytics",
    response_model=FlagsmithExperimentAnalyticsResponse,
    status_code=status.HTTP_200_OK,
    summary="Fetch Flagsmith experiment analytics",
    description=(
        "Retrieves real Flagsmith Experimentation results for the CareerLaunch "
        "internship_headline experiment via server-side Management API credentials."
    ),
)
def get_experiment_analytics(
    refresh: bool = Query(
        default=False,
        description="Request Flagsmith to trigger an experiment results refresh before reading.",
    ),
    settings: Settings = Depends(get_settings),
) -> FlagsmithExperimentAnalyticsResponse:
    return get_flagsmith_experiment_analytics(settings, refresh=refresh)
