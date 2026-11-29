from __future__ import annotations

import json
import time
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

_analytics_cache: tuple[float, FlagsmithExperimentAnalyticsResponse] | None = None
ANALYTICS_CACHE_TTL_SECONDS = 60.0


def clear_analytics_cache() -> None:
    """Clear the in-memory analytics cache (used for testing or forced resets)."""
    global _analytics_cache
    _analytics_cache = None


def _validate_flagsmith_base_url(base_url: str) -> str:
    parsed = urlparse(base_url.strip().rstrip("/"))
    if parsed.scheme != "https" or not parsed.netloc:
        raise ValueError("FLAGSMITH_API_BASE_URL must be a valid HTTPS URL.")
    hostname = (parsed.hostname or "").lower()
    if hostname not in ALLOWED_FLAGSMITH_HOSTS and not hostname.endswith(".flagsmith.com"):
        raise ValueError("FLAGSMITH_API_BASE_URL must target an authorized Flagsmith host.")
    return f"{parsed.scheme}://{parsed.netloc}{parsed.path}".rstrip("/")


def format_auth_header(token: str) -> str:
    """Format HTTP Authorization header for Flagsmith Management API.

    Organisation API Keys (typically starting with 'ser.') require 'Api-Key <token>'.
    Personal API tokens require 'Token <token>'.
    Preserves existing 'Api-Key ' or 'Token ' prefixes.
    """
    cleaned = token.strip()
    if not cleaned:
        return ""
    if cleaned.startswith(("Api-Key ", "Token ")):
        return cleaned
    if cleaned.startswith("ser."):
        return f"Api-Key {cleaned}"
    return f"Token {cleaned}"


def _flagsmith_request(
    *,
    base_url: str,
    path: str,
    token: str,
    method: str = "GET",
) -> Any:
    url = f"{base_url}{path}"
    headers = {
        "Authorization": format_auth_header(token),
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


def _extract_cloud_metrics(
    payload_data: dict[str, Any],
    experiment_def: dict[str, Any] | None = None,
) -> tuple[VariantExperimentMetrics | None, VariantExperimentMetrics | None, bool, str | None]:
    """Extract metrics from Flagsmith Cloud Bayesian Experimentation results payload.

    Structure:
      payload_data: {"metrics": [...], "exposures_timeseries": {"points": [...]}, ...}
    """
    inner = payload_data.get("payload") if isinstance(payload_data.get("payload"), dict) else payload_data
    metrics_list = inner.get("metrics")
    if not isinstance(metrics_list, list) or len(metrics_list) == 0:
        return None, None, False, None

    # Map metric IDs to names from experiment definition
    metric_names: dict[int | str, str] = {}
    if experiment_def and isinstance(experiment_def.get("metrics"), list):
        for m in experiment_def["metrics"]:
            if isinstance(m, dict):
                m_id = m.get("metric") or m.get("id")
                if m_id is not None:
                    metric_names[m_id] = str(m.get("metric_name") or "").lower()

    # Exposures from timeseries or metrics
    timeseries_exposures: dict[str, int] = {"control": 0, "treatment": 0}
    exp_ts = inner.get("exposures_timeseries")
    if isinstance(exp_ts, dict) and isinstance(exp_ts.get("points"), list):
        for pt in exp_ts["points"]:
            if isinstance(pt, dict) and isinstance(pt.get("new_identities"), dict):
                for k, v in pt["new_identities"].items():
                    k_norm = str(k).strip().lower()
                    if k_norm in timeseries_exposures:
                        timeseries_exposures[k_norm] += _coerce_non_negative_int(v)

    variant_exposures: dict[str, int] = {
        "control": timeseries_exposures["control"],
        "treatment": timeseries_exposures["treatment"],
    }
    cta_clicks: dict[str, int] = {"control": 0, "treatment": 0}
    completed_regs: dict[str, int] = {"control": 0, "treatment": 0}
    chance_to_win: dict[str, float | None] = {"control": None, "treatment": None}
    is_sig_by_variant: dict[str, bool | None] = {"control": None, "treatment": None}

    for idx, metric_item in enumerate(metrics_list):
        if not isinstance(metric_item, dict):
            continue
        m_id = metric_item.get("metric_id")
        m_name = (
            metric_names.get(m_id)
            or str(metric_item.get("name") or metric_item.get("metric_name") or "")
        ).strip().lower()

        is_signup = (
            "signup" in m_name
            or "register" in m_name
            or m_name == SECONDARY_EVENT_NAME
        )
        is_cta = (
            "cta" in m_name
            or "click" in m_name
            or m_name == PRIMARY_EVENT_NAME
            or (not is_signup and idx == 0)
        )

        variants_map = metric_item.get("variants")
        if isinstance(variants_map, dict):
            for v_key in ("control", "treatment"):
                v_data = variants_map.get(v_key)
                if isinstance(v_data, dict):
                    v_n = _coerce_non_negative_int(v_data.get("n"))
                    if v_n > variant_exposures[v_key]:
                        variant_exposures[v_key] = v_n

                    v_conversions = _coerce_non_negative_int(
                        v_data.get("sum")
                        or v_data.get("conversions")
                        or v_data.get("count")
                        or 0
                    )
                    if is_signup:
                        completed_regs[v_key] = max(completed_regs[v_key], v_conversions)
                    elif is_cta:
                        cta_clicks[v_key] = max(cta_clicks[v_key], v_conversions)

        inference = metric_item.get("inference")
        if isinstance(inference, dict):
            for v_key in ("control", "treatment"):
                inf_val = inference.get(v_key)
                if isinstance(inf_val, dict):
                    c_win = _coerce_optional_float(
                        inf_val.get("chance_to_win") or inf_val.get("win_probability")
                    )
                    if c_win is not None:
                        chance_to_win[v_key] = c_win
                    v_sig = inf_val.get("is_statistically_significant") or inf_val.get("is_significant")
                    if isinstance(v_sig, bool):
                        is_sig_by_variant[v_key] = v_sig

    control_metrics = VariantExperimentMetrics(
        variant="control",
        label="Control",
        exposed_visitors=variant_exposures["control"],
        cta_clicks=cta_clicks["control"],
        completed_registrations=completed_regs["control"],
        p_value=None,
        chance_to_win=chance_to_win["control"],
        is_statistically_significant=is_sig_by_variant["control"],
    )

    treatment_metrics = VariantExperimentMetrics(
        variant="treatment",
        label="Treatment",
        exposed_visitors=variant_exposures["treatment"],
        cta_clicks=cta_clicks["treatment"],
        completed_registrations=completed_regs["treatment"],
        p_value=None,
        chance_to_win=chance_to_win["treatment"],
        is_statistically_significant=is_sig_by_variant["treatment"],
    )

    has_real_stats = any(
        [
            control_metrics.chance_to_win is not None,
            treatment_metrics.chance_to_win is not None,
            control_metrics.is_statistically_significant is not None,
            treatment_metrics.is_statistically_significant is not None,
            isinstance(payload_data.get("is_statistically_significant"), bool),
        ]
    )

    is_significant = False
    if isinstance(payload_data.get("is_statistically_significant"), bool):
        is_significant = bool(payload_data["is_statistically_significant"])
    elif treatment_metrics.is_statistically_significant is True:
        is_significant = True
    elif (
        (treatment_metrics.chance_to_win or 0) >= 0.95
        and control_metrics.exposed_visitors > 0
        and treatment_metrics.exposed_visitors > 0
    ):
        is_significant = True

    winner: str | None = None
    winner_raw = str(
        payload_data.get("winning_variant")
        or (experiment_def.get("rollout_variant") if experiment_def else None)
        or ""
    ).strip().lower()
    if is_significant:
        if winner_raw in {"control", "treatment"}:
            winner = winner_raw
        elif (treatment_metrics.chance_to_win or 0) >= 0.95:
            winner = "treatment"

    return control_metrics, treatment_metrics, has_real_stats, winner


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
    global _analytics_cache
    if not refresh and _analytics_cache is not None:
        cached_time, cached_response = _analytics_cache
        if (time.monotonic() - cached_time) < ANALYTICS_CACHE_TTL_SECONDS:
            return cached_response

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

        matched_experiment: dict[str, Any] | None = None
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

    # Unwrap results container if nested under top-level 'results' dict
    results_dict: dict[str, Any] = (
        results_payload.get("results")
        if isinstance(results_payload.get("results"), dict)
        else results_payload
    )

    control_metrics: VariantExperimentMetrics | None = None
    treatment_metrics: VariantExperimentMetrics | None = None
    has_real_stats = False
    winning_variant: str | None = None

    # 1. Official Flagsmith Cloud Experimentation results structure (payload.metrics)
    if isinstance(results_dict.get("payload"), dict) or isinstance(results_dict.get("metrics"), list):
        control_metrics, treatment_metrics, has_real_stats, winning_variant = _extract_cloud_metrics(
            results_dict, matched_experiment
        )

    # 2. Fallback for flat variant list structure
    if control_metrics is None or treatment_metrics is None:
        raw_variants = results_dict.get("variants") or results_dict.get("results") or []
        if isinstance(raw_variants, list) and len(raw_variants) > 0:
            control_metrics = _extract_variant_metrics("control", raw_variants)
            treatment_metrics = _extract_variant_metrics("treatment", raw_variants)
            sig_flag = results_dict.get("is_statistically_significant")
            winner_raw = str(results_dict.get("winning_variant") or "").strip().lower()
            has_real_stats = any(
                [
                    isinstance(sig_flag, bool),
                    control_metrics is not None and (control_metrics.p_value is not None or control_metrics.chance_to_win is not None),
                    treatment_metrics is not None and (treatment_metrics.p_value is not None or treatment_metrics.chance_to_win is not None),
                ]
            )
            is_significant = bool(sig_flag) if isinstance(sig_flag, bool) else False
            winning_variant = winner_raw if is_significant and winner_raw in {"control", "treatment"} else None

    total_exposed = (
        (control_metrics.exposed_visitors if control_metrics else 0)
        + (treatment_metrics.exposed_visitors if treatment_metrics else 0)
    )
    if total_exposed == 0:
        response = FlagsmithExperimentAnalyticsResponse(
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
        _analytics_cache = (time.monotonic(), response)
        return response

    is_significant = winning_variant is not None

    response = FlagsmithExperimentAnalyticsResponse(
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
            else "Flagsmith Cloud Experimentation results loaded; statistical significance has not been reached yet."
            if has_real_stats
            else "Flagsmith Cloud Experimentation counts loaded; awaiting statistical significance threshold."
        ),
        last_refreshed_at=now,
    )
    _analytics_cache = (time.monotonic(), response)
    return response
