from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
import yaml
from sqlalchemy.exc import OperationalError

CAREERLAUNCH_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = CAREERLAUNCH_DIR / "backend"
FRONTEND_DIR = CAREERLAUNCH_DIR / "frontend"


def test_docker_compose_production_security_and_structure() -> None:
    compose_path = CAREERLAUNCH_DIR / "docker-compose.yml"
    dev_compose_path = CAREERLAUNCH_DIR / "docker-compose.dev.yml"
    assert compose_path.is_file()
    assert dev_compose_path.is_file()

    prod = yaml.safe_load(compose_path.read_text(encoding="utf-8"))
    dev = yaml.safe_load(dev_compose_path.read_text(encoding="utf-8"))

    services = prod["services"]
    assert {"postgres", "redis", "backend", "frontend"}.issubset(services.keys())

    # Database and Redis must not expose ports publicly
    assert "ports" not in services["postgres"]
    assert "ports" not in services["redis"]
    assert "ports" not in services["backend"]
    assert "ports" in services["frontend"]

    # Persistent PostgreSQL volume
    assert any("postgres_data" in vol for vol in services["postgres"]["volumes"])
    assert "postgres_data" in prod["volumes"]

    # Internal data-tier network isolation
    assert prod["networks"]["careerlaunch_data"]["internal"] is True
    assert set(services["postgres"]["networks"]) == {"careerlaunch_data"}
    assert set(services["redis"]["networks"]) == {"careerlaunch_data"}

    # Redis is optional via profile
    assert "redis" in services["redis"].get("profiles", [])

    # Health checks & dependencies
    for svc_name in ("postgres", "redis", "backend", "frontend"):
        assert "healthcheck" in services[svc_name]
        assert services[svc_name]["restart"] == "unless-stopped"

    assert services["backend"]["depends_on"]["postgres"]["condition"] == "service_healthy"
    assert services["frontend"]["depends_on"]["backend"]["condition"] == "service_healthy"

    # Frontend build args must NEVER receive FLAGSMITH_API_TOKEN
    frontend_build_args = services["frontend"]["build"]["args"]
    assert "FLAGSMITH_API_TOKEN" not in frontend_build_args
    assert "VITE_FLAGSMITH_API_TOKEN" not in frontend_build_args
    assert frontend_build_args["VITE_API_BASE_URL"] == "/"

    # Dev override keeps postgres/redis unexposed and uses development APP_ENV
    dev_services = dev["services"]
    assert "postgres" not in dev_services
    assert "redis" not in dev_services
    assert dev_services["backend"]["environment"]["APP_ENV"] == "development"


def test_dockerfiles_and_nginx_security_invariants() -> None:
    backend_dockerfile = (BACKEND_DIR / "Dockerfile").read_text(encoding="utf-8")
    backend_dockerignore = (BACKEND_DIR / ".dockerignore").read_text(encoding="utf-8")
    frontend_dockerfile = (FRONTEND_DIR / "Dockerfile").read_text(encoding="utf-8")
    frontend_dockerignore = (FRONTEND_DIR / ".dockerignore").read_text(encoding="utf-8")
    nginx_template = (FRONTEND_DIR / "nginx.conf.template").read_text(encoding="utf-8")

    # Backend Dockerfile requirements
    assert "FROM python:3.11-slim" in backend_dockerfile
    assert "USER appuser" in backend_dockerfile
    assert "EXPOSE 8001" in backend_dockerfile
    assert "HEALTHCHECK" in backend_dockerfile
    assert "STOPSIGNAL SIGTERM" in backend_dockerfile
    assert ".env\n" in backend_dockerignore
    assert ".venv/" in backend_dockerignore

    # Frontend multi-stage Dockerfile requirements
    assert "FROM node:" in frontend_dockerfile
    assert "npm ci" in frontend_dockerfile
    assert "npm run lint" in frontend_dockerfile
    assert "npm run test" in frontend_dockerfile
    assert "npm run build" in frontend_dockerfile
    assert "FROM nginx:" in frontend_dockerfile
    frontend_directives = "\n".join(
        line for line in frontend_dockerfile.splitlines() if not line.strip().startswith("#")
    )
    assert "FLAGSMITH_API_TOKEN" not in frontend_directives
    assert ".env\n" in frontend_dockerignore
    assert "node_modules/" in frontend_dockerignore

    # Nginx reverse-proxy & security header requirements
    assert "location /api/" in nginx_template
    assert "proxy_pass $backend_upstream;" in nginx_template
    assert "proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;" in nginx_template
    assert "proxy_set_header X-Real-IP $remote_addr;" in nginx_template
    assert "client_max_body_size" in nginx_template
    assert "gzip on;" in nginx_template
    assert "try_files $uri $uri/ /index.html;" in nginx_template
    assert "X-Content-Type-Options" in nginx_template
    assert "X-Frame-Options" in nginx_template
    assert "Content-Security-Policy" in nginx_template


def test_safe_migration_acquires_and_releases_postgres_advisory_lock(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from scripts import migrate

    executed_sql: list[str] = []

    class DummyConn:
        def execution_options(self, **_kwargs: object) -> "DummyConn":
            return self

        def execute(self, stmt: object, _params: object = None) -> None:
            executed_sql.append(str(stmt))

        def __enter__(self) -> "DummyConn":
            return self

        def __exit__(self, *_args: object) -> None:
            return None

    dummy_engine = SimpleNamespace(
        dialect=SimpleNamespace(name="postgresql"),
        connect=lambda: DummyConn(),
        dispose=MagicMock(),
    )

    monkeypatch.setattr(
        migrate,
        "get_settings",
        lambda: SimpleNamespace(build_database_url=lambda: "postgresql+psycopg2://u:p@db:5432/app"),
    )
    monkeypatch.setattr(migrate, "wait_for_database", lambda *_args, **_kwargs: None)
    monkeypatch.setattr(migrate, "create_engine", lambda *_args, **_kwargs: dummy_engine)

    upgrade_calls: list[str] = []
    monkeypatch.setattr(migrate.command, "upgrade", lambda _cfg, rev: upgrade_calls.append(rev))

    migrate.run_safe_migrations(timeout_seconds=5)

    assert upgrade_calls == ["head"]
    assert any("pg_advisory_lock" in sql for sql in executed_sql)
    assert any("pg_advisory_unlock" in sql for sql in executed_sql)
    dummy_engine.dispose.assert_called_once()


def test_safe_migration_releases_advisory_lock_on_upgrade_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from scripts import migrate

    executed_sql: list[str] = []

    class DummyConn:
        def execution_options(self, **_kwargs: object) -> "DummyConn":
            return self

        def execute(self, stmt: object, _params: object = None) -> None:
            executed_sql.append(str(stmt))

        def __enter__(self) -> "DummyConn":
            return self

        def __exit__(self, *_args: object) -> None:
            return None

    dummy_engine = SimpleNamespace(
        dialect=SimpleNamespace(name="postgresql"),
        connect=lambda: DummyConn(),
        dispose=MagicMock(),
    )

    monkeypatch.setattr(
        migrate,
        "get_settings",
        lambda: SimpleNamespace(build_database_url=lambda: "postgresql+psycopg2://u:p@db:5432/app"),
    )
    monkeypatch.setattr(migrate, "wait_for_database", lambda *_args, **_kwargs: None)
    monkeypatch.setattr(migrate, "create_engine", lambda *_args, **_kwargs: dummy_engine)

    def failing_upgrade(_cfg: object, _rev: str) -> None:
        raise RuntimeError("Simulated migration error")

    monkeypatch.setattr(migrate.command, "upgrade", failing_upgrade)

    with pytest.raises(RuntimeError, match="Simulated migration error"):
        migrate.run_safe_migrations(timeout_seconds=5)

    assert any("pg_advisory_lock" in sql for sql in executed_sql)
    assert any("pg_advisory_unlock" in sql for sql in executed_sql)


def test_wait_for_database_retries_until_ready(monkeypatch: pytest.MonkeyPatch) -> None:
    from scripts import migrate

    attempts = {"count": 0}

    class DummyConn:
        def execute(self, _stmt: object) -> None:
            return None

        def __enter__(self) -> "DummyConn":
            return self

        def __exit__(self, *_args: object) -> None:
            return None

    def make_engine(*_args: object, **_kwargs: object) -> SimpleNamespace:
        attempts["count"] += 1
        if attempts["count"] == 1:
            def failing_connect() -> DummyConn:
                raise OperationalError("SELECT 1", {}, Exception("db starting"))

            return SimpleNamespace(connect=failing_connect, dispose=lambda: None)
        return SimpleNamespace(connect=lambda: DummyConn(), dispose=lambda: None)

    monkeypatch.setattr(migrate, "create_engine", make_engine)
    monkeypatch.setattr(migrate.time, "sleep", lambda _s: None)

    migrate.wait_for_database("postgresql://localhost/test", timeout_seconds=5, poll_interval_seconds=0.01)
    assert attempts["count"] == 2


def test_jenkinsfile_declarative_structure_and_security() -> None:
    import re

    jenkinsfile_path = CAREERLAUNCH_DIR.parent / "Jenkinsfile"
    assert jenkinsfile_path.is_file()
    content = jenkinsfile_path.read_text(encoding="utf-8")

    # Declarative pipeline root and balanced braces
    assert content.lstrip().startswith("pipeline {")
    assert content.count("{") == content.count("}")
    assert content.count("(") == content.count(")")

    # Verify all 12 required stages appear in exact order
    expected_stages = [
        "Checkout",
        "Backend Dependency Installation",
        "Backend Linting and Tests",
        "Frontend npm ci",
        "Frontend Lint and TypeScript Checks",
        "Frontend Vitest Tests",
        "Frontend Production Build",
        "Docker Backend Image Build",
        "Docker Frontend Image Build",
        "Trivy Vulnerability Scanning",
        "Docker Compose Configuration Validation",
        "Deployment Approval",
    ]
    found_stages = re.findall(r"stage\('([^']+)'\)", content)
    assert found_stages == expected_stages

    # Security and deployment safety invariants
    assert "withCredentials(" in content
    assert "IMAGE_TAG = \"sha-${resolvedSha}\"" in content
    assert ":latest" not in content
    assert "trivy image --exit-code 1 --severity CRITICAL" in content
    assert "unset FLAGSMITH_API_TOKEN VITE_FLAGSMITH_API_TOKEN" in content
    assert "input(" in content
    assert "junit " in content
    assert re.search(r"^\s*aws\s+", content, re.MULTILINE) is None

