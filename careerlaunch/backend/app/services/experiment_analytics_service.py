from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlparse
from urllib.request import Request, urlopen

from app.core.config import Settings
from app.schemas.experiment_analytics import (
    FlagsmithExperimentAnalyticsResponse,
    VariantExperimentMetrics,
)

DEFAULT_EXPERIMENT_NAME = "CareerLaunch Headline Experiment"
DEFAULT_FEATURE_NAME = "internship_headline"
PRIMARY_EVENT_NAME = "cta_clicked"
SECONDARY_EVENT_NAME = "signup_completed"
ALLOWED_FLAGSMITH_HOSTS = {"api.flagsmith.com"}


def _validate_flagsmith_base_url(base_url: str) -> str:
    parsed = urlparse(base_url.strip().rstrip("/"))
    if parsed.scheme != "https" or not parsed.netloc:
        raise ValueError("FLAGSMITH_API_BASE_URL must be a valid HTTPS URL.")
    hostname = (parsed.hostname or "").lower()
    if hostname not in ALLOWED_FLAGSMITH_HOSTS and not hostname.endswith(".flagsmith.com"):
        raise ValueError("FLAGSMITH_API_BASE_URL must target an authorized Flagsmith host.")
    return f"{parsed.scheme}://{parsed.netloc}{parsed.path}".rstrip("/")


def _flagsmith_request(
    *,
    base_url: str,
    path: str,
    token: str,
    method: str = "GET",
) -> Any:
    url = f"{base_url}{path}"
    headers = {
        "Authorization": f"Token {token}" if not token.startswith(("Token ", "Api-Key ")) else token,
        "Accept": "application/json",
        "Content-Type": "application/json",
    }
    request = Request(url, headers=headers, method=method)
    with urlopen(request, timeout=10) as response:
        raw = response.read().decode("utf-8")
        return json.loads(raw) if raw.strip() else None


def _coerce_non_negative_int(value: Any) -> int:
    if isinstance(value, bool):
        return 0
    if isinstance(value, (int, float)) and value >= 0:
        return int(value)
    return 0


def _coerce_optional_float(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    return None


def _extract_variant_metrics(
    variant_key: str,
    raw_variants: list[dict[str, Any]],
) -> VariantExperimentMetrics | None:
    matched: dict[str, Any] | None = None
    for item in raw_variants:
        candidate = str(
            item.get("variant")
            or item.get("key")
            or item.get("feature_state_value")
            or item.get("name")
            or ""
        ).strip().lower()
        if candidate == variant_key or (
            variant_key == "control" and "find your next internship" in candidate
        ) or (
            variant_key == "treatment" and "launch your career" in candidate
        ):
            matched = item
            break

    if matched is None:
        return None

    exposures = _coerce_non_negative_int(
        matched.get("exposures")
        or matched.get("exposed_visitors")
        or matched.get("visitors")
        or matched.get("evaluations")
        or 0
    )

    cta_clicks = _coerce_non_negative_int(
        matched.get("cta_clicked")
        or matched.get("primary_conversions")
        or matched.get("conversions")
        or 0
    )
    registrations = _coerce_non_negative_int(
        matched.get("signup_completed")
        or matched.get("secondary_conversions")
        or 0
    )

    metrics_list = matched.get("metrics")
    if isinstance(metrics_list, list):
        for metric in metrics_list:
            if not isinstance(metric, dict):
                continue
            metric_name = str(metric.get("name") or metric.get("event_name") or "").strip().lower()
            metric_count = _coerce_non_negative_int(
                metric.get("conversions") or metric.get("count") or metric.get("value") or 0
            )
            if metric_name == PRIMARY_EVENT_NAME:
                cta_clicks = metric_count
            elif metric_name == SECONDARY_EVENT_NAME:
                registrations = metric_count

    p_value = _coerce_optional_float(matched.get("p_value"))
    chance_to_win = _coerce_optional_float(
        matched.get("chance_to_win") or matched.get("win_probability")
    )
    sig_raw = matched.get("is_statistically_significant")
    is_sig = sig_raw if isinstance(sig_raw, bool) else None

    return VariantExperimentMetrics(
        variant="control" if variant_key == "control" else "treatment",
        label="Control" if variant_key == "control" else "Treatment",
        exposed_visitors=exposures,
        cta_clicks=cta_clicks,
        completed_registrations=registrations,
        p_value=p_value,
        chance_to_win=chance_to_win,
        is_statistically_significant=is_sig,
    )


def get_flagsmith_experiment_analytics(
    settings: Settings,
    *,
    refresh: bool = False,
) -> FlagsmithExperimentAnalyticsResponse:
    now = datetime.now(timezone.utc)
    token = settings.flagsmith_api_token.strip()
    env_key = settings.flagsmith_environment_key.strip()

    if not token or not env_key:
        return FlagsmithExperimentAnalyticsResponse(
            source="unavailable",
            status="unconfigured",
            statistical_significance_available=False,
            is_statistically_significant=False,
            winning_variant=None,
            statistical_note=(
                "Flagsmith Management API credentials are not configured on the backend. "
                "Local browser-session descriptive analytics are used only when real local interactions exist."
            ),
            last_refreshed_at=now,
        )

    try:
        base_url = _validate_flagsmith_base_url(settings.flagsmith_api_base_url)
        safe_env = quote(env_key, safe="")

        experiment_id = settings.flagsmith_experiment_id
        experiment_name = DEFAULT_EXPERIMENT_NAME
        feature_name = DEFAULT_FEATURE_NAME

        if experiment_id is None:
            experiments_payload = _flagsmith_request(
                base_url=base_url,
                path=f"/environments/{safe_env}/experiments/",
                token=token,
            )
            candidates = (
                experiments_payload.get("results", [])
                if isinstance(experiments_payload, dict)
                else experiments_payload
                if isinstance(experiments_payload, list)
                else []
            )
            matched_experiment = None
            for exp in candidates:
                if not isinstance(exp, dict):
                    continue
                exp_feature = str(
                    (exp.get("feature") or {}).get("name")
                    if isinstance(exp.get("feature"), dict)
                    else exp.get("feature_name") or ""
                ).strip()
                exp_name = str(exp.get("name") or "").strip()
                if exp_feature == DEFAULT_FEATURE_NAME or exp_name == DEFAULT_EXPERIMENT_NAME:
                    matched_experiment = exp
                    break

            if not matched_experiment or matched_experiment.get("id") is None:
                return FlagsmithExperimentAnalyticsResponse(
                    source="unavailable",
                    status="no_data",
                    statistical_significance_available=False,
                    is_statistically_significant=False,
                    winning_variant=None,
                    statistical_note=(
                        "No Flagsmith experiment matching internship_headline was found in this environment."
                    ),
                    last_refreshed_at=now,
                )
            experiment_id = int(matched_experiment["id"])
            experiment_name = str(matched_experiment.get("name") or DEFAULT_EXPERIMENT_NAME)

        if refresh:
            try:
                _flagsmith_request(
                    base_url=base_url,
                    path=f"/environments/{safe_env}/experiments/{experiment_id}/results/refresh/",
                    token=token,
                    method="POST",
                )
            except (HTTPError, URLError):
                pass

        results_payload = _flagsmith_request(
            base_url=base_url,
            path=f"/environments/{safe_env}/experiments/{experiment_id}/results/",
            token=token,
        )
    except ValueError as exc:
        return FlagsmithExperimentAnalyticsResponse(
            source="unavailable",
            status="error",
            statistical_significance_available=False,
            is_statistically_significant=False,
            winning_variant=None,
            statistical_note="Invalid Flagsmith API configuration on backend.",
            last_refreshed_at=now,
            error_detail=str(exc),
        )
    except HTTPError as exc:
        return FlagsmithExperimentAnalyticsResponse(
            source="unavailable",
            status="error",
            statistical_significance_available=False,
            is_statistically_significant=False,
            winning_variant=None,
            statistical_note="Flagsmith Experimentation API returned an HTTP error.",
            last_refreshed_at=now,
            error_detail=f"Flagsmith API error (HTTP {exc.code}).",
        )
    except (URLError, TimeoutError, json.JSONDecodeError):
        return FlagsmithExperimentAnalyticsResponse(
            source="unavailable",
            status="error",
            statistical_significance_available=False,
            is_statistically_significant=False,
            winning_variant=None,
            statistical_note="Unable to reach Flagsmith Experimentation API.",
            last_refreshed_at=now,
            error_detail="Connection to Flagsmith Experimentation API failed.",
        )

    if not isinstance(results_payload, dict):
        return FlagsmithExperimentAnalyticsResponse(
            source="unavailable",
            experiment_name=experiment_name,
            feature_name=feature_name,
            status="no_data",
            statistical_significance_available=False,
            is_statistically_significant=False,
            winning_variant=None,
            statistical_note=(
                "Flagsmith Experimentation results have not been computed yet in the connected warehouse."
            ),
            last_refreshed_at=now,
        )

    raw_variants = results_payload.get("variants") or results_payload.get("results") or []
    if not isinstance(raw_variants, list) or len(raw_variants) == 0:
        return FlagsmithExperimentAnalyticsResponse(
            source="unavailable",
            experiment_name=experiment_name,
            feature_name=feature_name,
            status="no_data",
            statistical_significance_available=False,
            is_statistically_significant=False,
            winning_variant=None,
            statistical_note="Flagsmith Experimentation returned zero variant result rows.",
            last_refreshed_at=now,
        )

    control_metrics = _extract_variant_metrics("control", raw_variants)
    treatment_metrics = _extract_variant_metrics("treatment", raw_variants)

    total_exposed = (
        (control_metrics.exposed_visitors if control_metrics else 0)
        + (treatment_metrics.exposed_visitors if treatment_metrics else 0)
    )
    if total_exposed == 0:
        return FlagsmithExperimentAnalyticsResponse(
            source="unavailable",
            experiment_name=experiment_name,
            feature_name=feature_name,
            status="no_data",
            statistical_significance_available=False,
            is_statistically_significant=False,
            winning_variant=None,
            statistical_note="No exposed visitors have been aggregated by Flagsmith yet.",
            last_refreshed_at=now,
        )

    # Only report statistical significance / winning variant when Flagsmith provides real statistical output.
    sig_flag = results_payload.get("is_statistically_significant")
    winner_raw = str(results_payload.get("winning_variant") or "").strip().lower()
    has_real_stats = any(
        [
            isinstance(sig_flag, bool),
            control_metrics is not None and (control_metrics.p_value is not None or control_metrics.chance_to_win is not None),
            treatment_metrics is not None and (treatment_metrics.p_value is not None or treatment_metrics.chance_to_win is not None),
        ]
    )

    is_significant = bool(sig_flag) if isinstance(sig_flag, bool) else False
    winning_variant: str | None = (
        winner_raw
        if is_significant and winner_raw in {"control", "treatment"}
        else None
    )

    return FlagsmithExperimentAnalyticsResponse(
        source="flagsmith_cloud",
        experiment_name=experiment_name,
        feature_name=feature_name,
        status="completed" if is_significant and winning_variant else "running",
        control=control_metrics,
        treatment=treatment_metrics,
        statistical_significance_available=has_real_stats,
        is_statistically_significant=is_significant,
        winning_variant=winning_variant,  # type: ignore[arg-type]
        statistical_note=(
            "Statistical significance confirmed by Flagsmith Experimentation engine."
            if is_significant and winning_variant
            else "Flagsmith data loaded; statistical significance has not been reached yet."
            if has_real_stats
            else "Flagsmith counts loaded without statistical test output; no significance is claimed."
        ),
        last_refreshed_at=now,
    )
