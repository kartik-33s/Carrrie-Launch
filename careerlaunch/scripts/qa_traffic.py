#!/usr/bin/env python3
"""QA traffic generator for the CareerLaunch Development Flagsmith experiment.

Generates unique anonymous visitor UUIDs, evaluates real Flagsmith experiment
assignments via the official Python SDK (`get_experiment_flag`), simulates
configurable `cta_clicked` and `signup_completed` conversion rates with realistic
delays, and flushes all buffered events before exiting.

Safety guardrails:
- Requires explicit Development environment configuration.
- Refuses to run in Production or with a Production environment key.
- Never manually randomizes control/treatment assignment.
- Never writes fake registrations to production databases.
"""

from __future__ import annotations

import argparse
import os
import random
import sys
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Protocol
from urllib.parse import urlparse

DEFAULT_FEATURE_KEY = "internship_headline"
EVENT_CTA_CLICKED = "cta_clicked"
EVENT_SIGNUP_COMPLETED = "signup_completed"
CONTROL_VALUE = "Find Your Next Internship"
TREATMENT_VALUE = "Launch Your Career with the Right Internship"
ALLOWED_DEV_ENVIRONMENTS = {"development", "dev"}
BLOCKED_PROD_ENVIRONMENTS = {"production", "prod", "staging", "stage"}
DEFAULT_EDGE_API_URL = "https://edge.api.flagsmith.com/api/v1/"


class FlagsmithClientProtocol(Protocol):
    def get_experiment_flag(
        self,
        feature_name: str,
        *,
        identifier: str,
        traits: dict[str, Any] | None = None,
    ) -> Any: ...

    def track_event(
        self,
        event_name: str,
        *,
        identifier: str,
        value: float | int | None = None,
        traits: dict[str, Any] | None = None,
    ) -> Any: ...

    def flush_events(self) -> Any: ...


@dataclass
class TrafficSummary:
    environment: str
    feature_key: str
    visitors_requested: int
    unique_visitors_generated: int = 0
    exposures_recorded: int = 0
    variant_counts: dict[str, int] = field(
        default_factory=lambda: {"control": 0, "treatment": 0, "unassigned": 0}
    )
    cta_clicks_by_variant: dict[str, int] = field(
        default_factory=lambda: {"control": 0, "treatment": 0, "unassigned": 0}
    )
    signups_by_variant: dict[str, int] = field(
        default_factory=lambda: {"control": 0, "treatment": 0, "unassigned": 0}
    )
    cta_clicks_total: int = 0
    signups_total: int = 0
    flushed: bool = False
    duration_seconds: float = 0.0


class ConfigurationError(ValueError):
    """Raised when environment or CLI arguments violate safety requirements."""


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Generate Development QA traffic for CareerLaunch's Flagsmith "
            "internship_headline experiment using real Flagsmith assignments."
        )
    )
    parser.add_argument(
        "--env",
        dest="environment",
        default=os.environ.get("FLAGSMITH_ENV") or os.environ.get("CAREERLAUNCH_ENV") or "",
        help=(
            "Target environment name. Must explicitly be 'development' (or set "
            "FLAGSMITH_ENV=development / CAREERLAUNCH_ENV=development). "
            "Refuses 'production'."
        ),
    )
    parser.add_argument(
        "--env-key",
        dest="env_key",
        default=os.environ.get("FLAGSMITH_DEV_ENVIRONMENT_KEY") or "",
        help=(
            "Flagsmith Development Client-side or Server-side Environment Key "
            "(or set FLAGSMITH_DEV_ENVIRONMENT_KEY)."
        ),
    )
    parser.add_argument(
        "--feature",
        default=DEFAULT_FEATURE_KEY,
        help=f"Multivariate experiment feature flag key (default: {DEFAULT_FEATURE_KEY}).",
    )
    parser.add_argument(
        "--visitors",
        type=int,
        default=20,
        help="Number of unique visitor UUIDs to simulate (1-10000, default: 20).",
    )
    parser.add_argument(
        "--cta-rate",
        type=float,
        default=35.0,
        help="Percentage of exposed visitors that trigger cta_clicked (0-100, default: 35.0).",
    )
    parser.add_argument(
        "--signup-rate",
        type=float,
        default=12.0,
        help="Percentage of exposed visitors that trigger signup_completed (0-100, default: 12.0).",
    )
    parser.add_argument(
        "--min-delay",
        type=float,
        default=0.05,
        help="Minimum delay in seconds between simulated events (default: 0.05).",
    )
    parser.add_argument(
        "--max-delay",
        type=float,
        default=0.25,
        help="Maximum delay in seconds between simulated events (default: 0.25).",
    )
    parser.add_argument(
        "--user-type",
        choices=["visitor", "internal_qa"],
        default="visitor",
        help=(
            "Value for Flagsmith identity trait 'user_type' "
            "(default: visitor; use internal_qa to target the internal_qa segment)."
        ),
    )
    parser.add_argument(
        "--api-url",
        default=os.environ.get("FLAGSMITH_API_URL") or DEFAULT_EDGE_API_URL,
        help=f"Flagsmith Edge API URL (default: {DEFAULT_EDGE_API_URL}).",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=None,
        help=(
            "Optional PRNG seed for reproducible click/signup simulation rates "
            "(never affects Flagsmith variant assignment)."
        ),
    )
    return parser.parse_args(argv)


def validate_runtime_configuration(
    args: argparse.Namespace,
    environ: dict[str, str] | None = None,
) -> tuple[str, str]:
    """Ensure explicit Development environment config and refuse Production."""
    env_map = environ if environ is not None else os.environ

    # Check ambient environment variables that could indicate a Production runtime.
    for var_name in ("APP_ENV", "NODE_ENV", "ENVIRONMENT", "CAREERLAUNCH_ENV", "FLAGSMITH_ENV"):
        ambient = env_map.get(var_name, "").strip().lower()
        if ambient in BLOCKED_PROD_ENVIRONMENTS:
            raise ConfigurationError(
                f"Refusing to run: {var_name}={ambient!r} indicates a non-development environment."
            )

    explicit_env = (args.environment or "").strip().lower()
    if not explicit_env:
        raise ConfigurationError(
            "Explicit Development environment is required. Pass --env development "
            "or set FLAGSMITH_ENV=development."
        )
    if explicit_env in BLOCKED_PROD_ENVIRONMENTS or explicit_env not in ALLOWED_DEV_ENVIRONMENTS:
        raise ConfigurationError(
            f"Refusing to run for environment {explicit_env!r}. "
            "Only 'development' is permitted for QA traffic generation."
        )

    env_key = (args.env_key or "").strip()
    if not env_key:
        raise ConfigurationError(
            "Flagsmith Development environment key is required. Pass --env-key <key> "
            "or set FLAGSMITH_DEV_ENVIRONMENT_KEY."
        )

    for prod_var in ("FLAGSMITH_PROD_ENVIRONMENT_KEY", "FLAGSMITH_PRODUCTION_ENVIRONMENT_KEY"):
        prod_key = env_map.get(prod_var, "").strip()
        if prod_key and env_key == prod_key:
            raise ConfigurationError(
                f"Refusing to run: supplied environment key matches {prod_var}."
            )

    if env_key.lower().startswith(("ser.", "org_", "token ")):
        # Flagsmith Management / Organisation tokens must not be used here;
        # Server-side SDK keys work, Management API tokens do not.
        if env_key.lower().startswith(("org_", "token ")):
            raise ConfigurationError(
                "Refusing to run: supply a Flagsmith Environment SDK key, not a Management API token."
            )

    parsed_api = urlparse((args.api_url or "").strip())
    if parsed_api.scheme != "https" or not parsed_api.netloc:
        raise ConfigurationError(
            "--api-url must be a valid HTTPS Flagsmith API URL."
        )

    if args.visitors < 1 or args.visitors > 10000:
        raise ConfigurationError("--visitors must be between 1 and 10000.")
    if not (0.0 <= args.cta_rate <= 100.0):
        raise ConfigurationError("--cta-rate must be between 0 and 100.")
    if not (0.0 <= args.signup_rate <= 100.0):
        raise ConfigurationError("--signup-rate must be between 0 and 100.")
    if args.min_delay < 0.0 or args.max_delay < 0.0 or args.min_delay > args.max_delay:
        raise ConfigurationError(
            "--min-delay and --max-delay must be >= 0 with min-delay <= max-delay."
        )

    feature_key = (args.feature or "").strip()
    if not feature_key:
        raise ConfigurationError("--feature must be a non-empty feature flag key.")

    return "development", env_key


def create_flagsmith_client(environment_key: str, api_url: str) -> Any:
    """Instantiate the official Flagsmith Python SDK with event tracking enabled."""
    try:
        from flagsmith import Flagsmith
    except ImportError as exc:
        raise RuntimeError(
            "The official 'flagsmith' Python SDK (>=6.3.0) is not installed. "
            "Install it with: pip install -r careerlaunch/scripts/requirements.txt"
        ) from exc

    return Flagsmith(
        environment_key=environment_key,
        api_url=api_url,
        enable_events=True,
    )


def classify_assigned_variant(flag: Any) -> str:
    """Classify the real Flagsmith-assigned variant without any local randomization."""
    if flag is None or not getattr(flag, "enabled", False):
        return "unassigned"

    variant_name = getattr(flag, "variant", None)
    if isinstance(variant_name, str):
        normalized_variant = variant_name.strip().lower()
        if normalized_variant in {"control", "treatment"}:
            return normalized_variant

    value = getattr(flag, "value", None)
    if isinstance(value, str):
        normalized_value = value.strip().lower()
        if normalized_value == CONTROL_VALUE.lower():
            return "control"
        if normalized_value == TREATMENT_VALUE.lower():
            return "treatment"

    return "unassigned"


def _pause(rng: random.Random, min_delay: float, max_delay: float) -> None:
    if max_delay <= 0.0:
        return
    delay = rng.uniform(min_delay, max_delay)
    if delay > 0.0:
        time.sleep(delay)


def generate_qa_traffic(
    *,
    client: Any,
    environment: str,
    feature_key: str,
    visitors: int,
    cta_rate: float,
    signup_rate: float,
    min_delay: float,
    max_delay: float,
    user_type: str = "visitor",
    seed: int | None = None,
) -> TrafficSummary:
    """Run QA visitor simulations against Flagsmith and flush all buffered events."""
    rng = random.Random(seed)
    summary = TrafficSummary(
        environment=environment,
        feature_key=feature_key,
        visitors_requested=visitors,
    )
    seen_uuids: set[str] = set()
    started = time.monotonic()

    try:
        for _ in range(visitors):
            visitor_id = str(uuid.uuid4())
            while visitor_id in seen_uuids:
                visitor_id = str(uuid.uuid4())
            seen_uuids.add(visitor_id)
            summary.unique_visitors_generated += 1

            traits = {"user_type": user_type}

            # Real Flagsmith experiment assignment and exposure tracking (never randomized locally)
            flag = client.get_experiment_flag(
                feature_key,
                identifier=visitor_id,
                traits=traits,
            )
            summary.exposures_recorded += 1

            assigned_variant = classify_assigned_variant(flag)
            summary.variant_counts[assigned_variant] += 1

            # Realistic delay before potential CTA click
            _pause(rng, min_delay, max_delay)

            if rng.random() * 100.0 < cta_rate:
                client.track_event(
                    EVENT_CTA_CLICKED,
                    identifier=visitor_id,
                    traits=traits,
                )
                summary.cta_clicks_total += 1
                summary.cta_clicks_by_variant[assigned_variant] += 1

                # Realistic delay before potential registration completion
                _pause(rng, min_delay, max_delay)

            if rng.random() * 100.0 < signup_rate:
                client.track_event(
                    EVENT_SIGNUP_COMPLETED,
                    identifier=visitor_id,
                    traits=traits,
                )
                summary.signups_total += 1
                summary.signups_by_variant[assigned_variant] += 1

            # Brief pacing delay before next visitor arrives
            _pause(rng, min_delay, max_delay)
    finally:
        if hasattr(client, "flush_events"):
            client.flush_events()
            summary.flushed = True
        if hasattr(client, "close"):
            try:
                client.close()
            except TypeError:
                # Some SDK versions accept timeout_ms; avoid failing shutdown if signature differs.
                client.close(5000)

    summary.duration_seconds = time.monotonic() - started
    return summary


def format_summary(summary: TrafficSummary) -> str:
    total = summary.unique_visitors_generated
    cta_pct = (summary.cta_clicks_total / total * 100.0) if total > 0 else 0.0
    signup_pct = (summary.signups_total / total * 100.0) if total > 0 else 0.0

    lines = [
        "",
        "CareerLaunch QA Traffic Summary",
        "===============================",
        f"Environment:               {summary.environment}",
        f"Experiment Feature Flag:   {summary.feature_key}",
        f"Unique Visitor UUIDs:      {summary.unique_visitors_generated}",
        f"Exposures Requested:       {summary.exposures_recorded}",
        "",
        "Flagsmith Variant Assignments (from SDK, never randomized locally):",
        f"  Control:                 {summary.variant_counts['control']}",
        f"  Treatment:               {summary.variant_counts['treatment']}",
        f"  Unassigned / Disabled:   {summary.variant_counts['unassigned']}",
        "",
        "Generated Conversion Events:",
        f"  {EVENT_CTA_CLICKED}:            {summary.cta_clicks_total} ({cta_pct:.1f}% of visitors)",
        f"    - Control:             {summary.cta_clicks_by_variant['control']}",
        f"    - Treatment:           {summary.cta_clicks_by_variant['treatment']}",
        f"    - Unassigned:          {summary.cta_clicks_by_variant['unassigned']}",
        f"  {EVENT_SIGNUP_COMPLETED}:       {summary.signups_total} ({signup_pct:.1f}% of visitors)",
        f"    - Control:             {summary.signups_by_variant['control']}",
        f"    - Treatment:           {summary.signups_by_variant['treatment']}",
        f"    - Unassigned:          {summary.signups_by_variant['unassigned']}",
        "",
        f"Events Flushed:            {'Yes' if summary.flushed else 'No'}",
        f"Elapsed Time:              {summary.duration_seconds:.2f}s",
        "",
    ]
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    try:
        args = parse_args(argv)
        environment, env_key = validate_runtime_configuration(args)
        client = create_flagsmith_client(env_key, args.api_url.strip())
        summary = generate_qa_traffic(
            client=client,
            environment=environment,
            feature_key=args.feature.strip(),
            visitors=args.visitors,
            cta_rate=args.cta_rate,
            signup_rate=args.signup_rate,
            min_delay=args.min_delay,
            max_delay=args.max_delay,
            user_type=args.user_type,
            seed=args.seed,
        )
        print(format_summary(summary))
        return 0
    except ConfigurationError as exc:
        print(f"Configuration error: {exc}", file=sys.stderr)
        return 2
    except Exception as exc:
        print(f"QA traffic generation failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
