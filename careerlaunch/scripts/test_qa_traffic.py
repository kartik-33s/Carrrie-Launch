import os
import sys
import unittest
import uuid
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import qa_traffic  # noqa: E402


class FakeFlagsmithClient:
    def __init__(self, values_by_call: list[tuple[bool, str, str | None]]):
        self._responses = list(values_by_call)
        self.exposure_calls: list[tuple[str, str, dict | None]] = []
        self.tracked_events: list[tuple[str, str, dict | None]] = []
        self.flush_calls = 0
        self.close_calls = 0

    def get_experiment_flag(self, feature_name: str, *, identifier: str, traits=None):
        self.exposure_calls.append((feature_name, identifier, traits))
        idx = len(self.exposure_calls) - 1
        enabled, value, variant = self._responses[idx % len(self._responses)]
        return SimpleNamespace(enabled=enabled, value=value, variant=variant)

    def track_event(self, event_name: str, *, identifier: str, value=None, traits=None):
        self.tracked_events.append((event_name, identifier, traits))

    def flush_events(self):
        self.flush_calls += 1

    def close(self):
        self.close_calls += 1


class QaTrafficGeneratorTests(unittest.TestCase):
    def test_requires_explicit_development_environment(self):
        args = qa_traffic.parse_args(["--env-key", "dev-key-123"])
        with self.assertRaises(qa_traffic.ConfigurationError):
            qa_traffic.validate_runtime_configuration(args, environ={})

    def test_refuses_production_environment_via_flag_or_env_var(self):
        prod_args = qa_traffic.parse_args(
            ["--env", "production", "--env-key", "dev-key-123"]
        )
        with self.assertRaises(qa_traffic.ConfigurationError):
            qa_traffic.validate_runtime_configuration(prod_args, environ={})

        dev_args = qa_traffic.parse_args(
            ["--env", "development", "--env-key", "dev-key-123"]
        )
        with self.assertRaises(qa_traffic.ConfigurationError):
            qa_traffic.validate_runtime_configuration(
                dev_args, environ={"APP_ENV": "production"}
            )

    def test_refuses_matching_production_environment_key(self):
        args = qa_traffic.parse_args(
            ["--env", "development", "--env-key", "shared-secret-key"]
        )
        with self.assertRaises(qa_traffic.ConfigurationError):
            qa_traffic.validate_runtime_configuration(
                args, environ={"FLAGSMITH_PROD_ENVIRONMENT_KEY": "shared-secret-key"}
            )

    def test_generates_unique_uuids_uses_flagsmith_assignment_and_flushes_events(self):
        fake_client = FakeFlagsmithClient(
            [
                (True, qa_traffic.CONTROL_VALUE, "control"),
                (True, qa_traffic.TREATMENT_VALUE, "treatment"),
            ]
        )

        summary = qa_traffic.generate_qa_traffic(
            client=fake_client,
            environment="development",
            feature_key="internship_headline",
            visitors=6,
            cta_rate=100.0,
            signup_rate=50.0,
            min_delay=0.0,
            max_delay=0.0,
            user_type="visitor",
            seed=42,
        )

        self.assertEqual(summary.unique_visitors_generated, 6)
        self.assertEqual(summary.exposures_recorded, 6)
        self.assertEqual(summary.variant_counts["control"], 3)
        self.assertEqual(summary.variant_counts["treatment"], 3)
        self.assertEqual(summary.cta_clicks_total, 6)
        self.assertTrue(summary.flushed)
        self.assertEqual(fake_client.flush_calls, 1)
        self.assertEqual(fake_client.close_calls, 1)

        exposed_ids = [call[1] for call in fake_client.exposure_calls]
        self.assertEqual(len(set(exposed_ids)), 6)
        for vid in exposed_ids:
            parsed = uuid.UUID(vid, version=4)
            self.assertEqual(str(parsed), vid)

        # Every tracked conversion uses the exact same identity from exposure
        exposed_set = set(exposed_ids)
        for event_name, identifier, _traits in fake_client.tracked_events:
            self.assertIn(event_name, {qa_traffic.EVENT_CTA_CLICKED, qa_traffic.EVENT_SIGNUP_COMPLETED})
            self.assertIn(identifier, exposed_set)

    def test_flushes_events_even_when_error_occurs_mid_run(self):
        broken_client = MagicMock()
        broken_client.get_experiment_flag.side_effect = RuntimeError("Flagsmith API down")

        with self.assertRaises(RuntimeError):
            qa_traffic.generate_qa_traffic(
                client=broken_client,
                environment="development",
                feature_key="internship_headline",
                visitors=3,
                cta_rate=50.0,
                signup_rate=20.0,
                min_delay=0.0,
                max_delay=0.0,
            )

        broken_client.flush_events.assert_called_once()

    def test_main_returns_exit_code_2_for_production_configuration(self):
        with patch.dict(os.environ, {}, clear=True):
            code = qa_traffic.main(["--env", "production", "--env-key", "prod-key"])
            self.assertEqual(code, 2)


if __name__ == "__main__":
    unittest.main()
