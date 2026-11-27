from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class VariantExperimentMetrics(BaseModel):
    variant: Literal["control", "treatment"]
    label: str
    exposed_visitors: int
    cta_clicks: int
    completed_registrations: int
    p_value: float | None = None
    chance_to_win: float | None = None
    is_statistically_significant: bool | None = None


class FlagsmithExperimentAnalyticsResponse(BaseModel):
    source: Literal["flagsmith_cloud", "unavailable"]
    experiment_name: str = "CareerLaunch Headline Experiment"
    feature_name: str = "internship_headline"
    status: Literal["running", "completed", "no_data", "unconfigured", "error"]
    control: VariantExperimentMetrics | None = None
    treatment: VariantExperimentMetrics | None = None
    statistical_significance_available: bool = False
    is_statistically_significant: bool = False
    winning_variant: Literal["control", "treatment"] | None = None
    statistical_note: str
    last_refreshed_at: datetime
    error_detail: str | None = None
