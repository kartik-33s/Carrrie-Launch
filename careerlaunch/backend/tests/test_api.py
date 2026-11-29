from collections.abc import Generator
from pathlib import Path
import sys

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.db.base import Base  # noqa: E402
from app.db.seed import INITIAL_INTERNSHIPS  # noqa: E402
from app.db.session import get_db  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models.internship import Internship  # noqa: E402
from app.models.registration import Registration  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services.admin_auth_service import create_admin_user  # noqa: E402


@pytest.fixture()
def db_session_factory() -> Generator[sessionmaker[Session], None, None]:
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    with TestingSessionLocal() as db:
        for item in INITIAL_INTERNSHIPS:
            db.add(Internship(**item))
        db.add(
            Internship(
                title="Archived Operations Intern",
                company="Legacy Corp",
                location="Delhi",
                description="Inactive listing used to verify active filtering and 400 validation.",
                required_skills=["Operations"],
                category="Product Management",
                internship_type="On-site",
                duration="8 weeks",
                is_active=False,
            )
        )
        db.commit()

    yield TestingSessionLocal

    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture(autouse=True)
def _reset_limiters() -> Generator[None, None, None]:
    from app.core.rate_limiter import reset_rate_limiters

    reset_rate_limiters()
    yield
    reset_rate_limiters()


@pytest.fixture()
def client(db_session_factory: sessionmaker[Session]) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_get_db() -> Generator[Session, None, None]:
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "CareerLaunch API"
    assert payload["database"] in {"connected", "unconfigured", "unreachable"}
    assert payload["timestamp"]


def test_list_internships_filters_and_excludes_inactive_by_default(
    client: TestClient,
    db_session_factory: sessionmaker[Session],
) -> None:
    response = client.get("/api/internships")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == len(INITIAL_INTERNSHIPS)
    assert len(data["items"]) == len(INITIAL_INTERNSHIPS)
    assert all(item["is_active"] is True for item in data["items"])

    # Filter by search matching required_skills
    fastapi_search = client.get("/api/internships", params={"search": "FastAPI"})
    assert fastapi_search.status_code == 200
    titles = {item["title"] for item in fastapi_search.json()["items"]}
    assert "Backend API Intern (Python & FastAPI)" in titles

    # Filter by location + internship_type
    remote_data = client.get(
        "/api/internships",
        params={"location": "Remote", "category": "Data Science", "internship_type": "Remote"},
    )
    assert remote_data.status_code == 200
    assert remote_data.json()["total"] == 1
    assert remote_data.json()["items"][0]["company"] == "Solstice Health"

    # include_inactive=true requires admin authentication
    unauth_inactive = client.get("/api/internships", params={"include_inactive": "true"})
    assert unauth_inactive.status_code == 401

    with db_session_factory() as db:
        create_admin_user(
            db,
            username="internshipadmin",
            email="internadmin@careerlaunch.com",
            password="SecureAdminPassword123!",
            full_name="Internship Admin",
        )
    login_resp = client.post(
        "/api/admin/login",
        json={"username_or_email": "internshipadmin", "password": "SecureAdminPassword123!"},
    )
    assert login_resp.status_code == 200

    with_inactive = client.get("/api/internships", params={"include_inactive": "true"})
    assert with_inactive.status_code == 200
    assert with_inactive.json()["total"] == len(INITIAL_INTERNSHIPS) + 1
    client.cookies.clear()


def test_get_internship_by_id_and_not_found(client: TestClient) -> None:
    listing = client.get("/api/internships").json()["items"][0]
    detail_response = client.get(f"/api/internships/{listing['id']}")
    assert detail_response.status_code == 200
    assert detail_response.json()["id"] == listing["id"]
    assert detail_response.json()["title"] == listing["title"]

    missing_response = client.get("/api/internships/999999")
    assert missing_response.status_code == 404

    invalid_response = client.get("/api/internships/0")
    assert invalid_response.status_code == 422


def test_create_registration_saves_internship_fk_and_prevents_duplicates(
    client: TestClient,
    db_session_factory: sessionmaker[Session],
) -> None:
    active_internship = client.get("/api/internships").json()["items"][0]

    payload = {
        "full_name": "Ananya Sharma",
        "email": "Ananya.Sharma@University.EDU",
        "college": "National Institute of Technology",
        "course": "B.Tech Computer Science",
        "graduation_year": 2027,
        "skills": ["React", "TypeScript", "react"],
        "internship_id": active_internship["id"],
        "experiment_identity": "11111111-1111-4111-8111-111111111111",
    }

    create_resp = client.post("/api/registrations", json=payload)
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["internship_id"] == active_internship["id"]
    assert created["internship"]["id"] == active_internship["id"]
    assert created["internship"]["title"] == active_internship["title"]
    assert created["user"]["email"] == "ananya.sharma@university.edu"
    assert created["user"]["skills"] == ["React", "TypeScript"]
    assert created["experiment_identity"] == "11111111-1111-4111-8111-111111111111"

    # Verify foreign key persisted directly in database
    with db_session_factory() as db:
        saved_reg = db.execute(select(Registration)).scalar_one()
        assert saved_reg.internship_id == active_internship["id"]
        assert saved_reg.user_id == created["user_id"]

    # Duplicate email (case-insensitive) is rejected with 409 Conflict
    duplicate_resp = client.post(
        "/api/registrations",
        json={
            **payload,
            "email": "ananya.sharma@university.edu",
            "internship_id": None,
        },
    )
    assert duplicate_resp.status_code == 409
    assert "already exists" in duplicate_resp.json()["detail"].lower()

    # Ensure no second user or registration row was created
    with db_session_factory() as db:
        assert len(db.execute(select(User)).scalars().all()) == 1
        assert len(db.execute(select(Registration)).scalars().all()) == 1


def test_create_registration_validates_internship_fk_and_general_profile(
    client: TestClient,
    db_session_factory: sessionmaker[Session],
) -> None:
    # General profile registration with internship_id=None succeeds
    general_resp = client.post(
        "/api/registrations",
        json={
            "full_name": "Kabir Nair",
            "email": "kabir.nair@college.edu",
            "college": "IIIT Bengaluru",
            "course": "B.Tech IT",
            "graduation_year": 2028,
            "skills": ["Python", "SQL"],
            "internship_id": None,
            "experiment_identity": "22222222-2222-4222-8222-222222222222",
        },
    )
    assert general_resp.status_code == 201
    assert general_resp.json()["internship_id"] is None
    assert general_resp.json()["internship"] is None

    # Nonexistent internship_id -> 404
    missing_internship_resp = client.post(
        "/api/registrations",
        json={
            "full_name": "Riya Patel",
            "email": "riya@college.edu",
            "college": "BITS Pilani",
            "course": "B.E. CS",
            "graduation_year": 2027,
            "skills": ["Python"],
            "internship_id": 99999,
        },
    )
    assert missing_internship_resp.status_code == 404

    # Inactive internship_id -> 400
    with db_session_factory() as db:
        inactive_listing = db.execute(
            select(Internship).where(Internship.is_active.is_(False))
        ).scalar_one()
        inactive_id = inactive_listing.id

    inactive_resp = client.post(
        "/api/registrations",
        json={
            "full_name": "Riya Patel",
            "email": "riya@college.edu",
            "college": "BITS Pilani",
            "course": "B.E. CS",
            "graduation_year": 2027,
            "skills": ["Python"],
            "internship_id": inactive_id,
        },
    )
    assert inactive_resp.status_code == 400


def test_admin_authentication_and_endpoints(client: TestClient, db_session_factory) -> None:
    from app.services.admin_auth_service import create_admin_user

    # 1. Unauthenticated requests return 401
    res_overview = client.get("/api/admin/overview")
    assert res_overview.status_code == 401

    res_regs = client.get("/api/admin/registrations")
    assert res_regs.status_code == 401

    # Create test admin user in test db session
    with db_session_factory() as db:
        create_admin_user(
            db,
            username="superadmin",
            email="superadmin@careerlaunch.com",
            password="SecureAdminPassword123!",
            full_name="Super Admin",
            role="admin",
        )

    # 2. Invalid credentials rejected
    fail_login = client.post(
        "/api/admin/login",
        json={"username_or_email": "superadmin", "password": "WrongPassword!"},
    )
    assert fail_login.status_code == 401

    # 3. Valid administrator login succeeds
    success_login = client.post(
        "/api/admin/login",
        json={"username_or_email": "superadmin", "password": "SecureAdminPassword123!"},
    )
    assert success_login.status_code == 200
    login_data = success_login.json()
    assert login_data["success"] is True
    assert login_data["admin"]["username"] == "superadmin"

    # 4. Authenticated admin can access admin endpoints
    active_items = client.get("/api/internships").json()["items"]
    target = active_items[0]

    client.post(
        "/api/registrations",
        json={
            "full_name": "Meera Iyer",
            "email": "meera@uni.edu",
            "college": "IIT Madras",
            "course": "B.Tech CS",
            "graduation_year": 2027,
            "skills": ["Python", "FastAPI"],
            "internship_id": target["id"],
        },
    )

    overview_resp = client.get("/api/admin/overview")
    assert overview_resp.status_code == 200
    overview = overview_resp.json()
    assert overview["total_registrations"] == 1

    regs_resp = client.get("/api/admin/registrations")
    assert regs_resp.status_code == 200
    data = regs_resp.json()
    assert len(data["items"]) == 1
    assert data["items"][0]["full_name"] == "Meera Iyer"

    # 5. Logout invalidates session
    logout_resp = client.post("/api/admin/logout")
    assert logout_resp.status_code == 200

    # Subsequent access without session returns 401
    overview_after_logout = client.get("/api/admin/overview")
    assert overview_after_logout.status_code == 401


def test_experiment_analytics_unconfigured_returns_safe_unavailable(client: TestClient, db_session_factory) -> None:
    from app.services.admin_auth_service import create_admin_user

    with db_session_factory() as db:
        create_admin_user(
            db,
            username="analyticsadmin",
            email="analyticsadmin@careerlaunch.com",
            password="SecureAdminPassword123!",
            full_name="Analytics Admin",
            role="admin",
        )
    client.post(
        "/api/admin/login",
        json={"username_or_email": "analyticsadmin", "password": "SecureAdminPassword123!"},
        headers={"Origin": "http://testserver", "Referer": "http://testserver/"},
    )

    resp = client.get("/api/experiments/analytics")
    assert resp.status_code == 200
    data = resp.json()
    assert data["source"] == "unavailable"
    assert data["status"] == "unconfigured"
    assert data["is_statistically_significant"] is False
    assert data["winning_variant"] is None


def test_settings_parses_comma_separated_cors_and_blank_experiment_id(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.core.config import Settings

    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173, http://127.0.0.1:5173")
    monkeypatch.setenv("FLAGSMITH_EXPERIMENT_ID", "")

    settings = Settings(_env_file=None)
    assert settings.cors_origins == ["http://localhost:5173", "http://127.0.0.1:5173"]
    assert settings.flagsmith_experiment_id is None

    monkeypatch.setenv("CORS_ORIGINS", '["http://localhost:3000"]')
    monkeypatch.setenv("FLAGSMITH_EXPERIMENT_ID", "42")

    json_settings = Settings(_env_file=None)
    assert json_settings.cors_origins == ["http://localhost:3000"]
    assert json_settings.flagsmith_experiment_id == 42


def test_format_auth_header_supports_organisation_and_personal_tokens() -> None:
    from app.services.experiment_analytics_service import format_auth_header

    # Organisation API Key starting with ser.
    assert format_auth_header("ser.sample_org_token_123") == "Api-Key ser.sample_org_token_123"

    # Personal API token
    assert format_auth_header("sample_personal_token_456") == "Token sample_personal_token_456"

    # Pre-prefixed headers preserved without duplication
    assert format_auth_header("Api-Key ser.existing_key") == "Api-Key ser.existing_key"
    assert format_auth_header("Token existing_token") == "Token existing_token"

    # Blank / whitespace returns empty
    assert format_auth_header("") == ""
    assert format_auth_header("   ") == ""


def test_flagsmith_cloud_experiment_analytics_parsing(monkeypatch: pytest.MonkeyPatch, client: TestClient, db_session_factory) -> None:
    from app.services import experiment_analytics_service

    # Mock _flagsmith_request to return real Cloud payload structure
    cloud_experiments_payload = {
        "results": [
            {
                "id": 1649,
                "name": "CareerLaunch Headline Experiment",
                "feature": {"name": "internship_headline"},
                "metrics": [
                    {"id": 2057, "metric": 1679, "metric_name": "CTA Clicks"}
                ],
                "rollout_variant": None,
            }
        ]
    }
    cloud_results_payload = {
        "results": {
            "as_of": "2026-11-28T12:09:06Z",
            "is_final": False,
            "payload": {
                "metrics": [
                    {
                        "metric_id": 1679,
                        "variants": {
                            "control": {"n": 2, "sum": 1.0, "sum_squares": 1.0},
                            "treatment": {"n": 2, "sum": 0.0, "sum_squares": 0.0},
                        },
                        "inference": {"treatment": None},
                    }
                ],
                "exposures_timeseries": {
                    "points": [
                        {"bucket": "2026-11-28T11:00:00Z", "new_identities": {"control": 2, "treatment": 2}}
                    ]
                },
            },
        }
    }

    def mock_flagsmith_request(*, base_url: str, path: str, token: str, method: str = "GET"):
        if "results/refresh" in path:
            return {"accepted": True}
        if "results" in path:
            return cloud_results_payload
        return cloud_experiments_payload

    monkeypatch.setattr(experiment_analytics_service, "_flagsmith_request", mock_flagsmith_request)

    # Provide temporary mock credentials on settings
    from app.core.config import get_settings
    from app.services.admin_auth_service import create_admin_user
    settings = get_settings()
    monkeypatch.setattr(settings, "flagsmith_api_token", "ser.test_token")
    monkeypatch.setattr(settings, "flagsmith_environment_key", "test_env_key")

    with db_session_factory() as db:
        create_admin_user(
            db,
            username="superadmin",
            email="superadmin@careerlaunch.com",
            password="SecureAdminPassword123!",
            full_name="Super Admin",
            role="admin",
        )

    client.post(
        "/api/admin/login",
        json={"username_or_email": "superadmin", "password": "SecureAdminPassword123!"},
        headers={"Origin": "http://testserver", "Referer": "http://testserver/"},
    )

    resp = client.get("/api/experiments/analytics?refresh=true")
    assert resp.status_code == 200
    data = resp.json()
    assert data["source"] == "flagsmith_cloud"
    assert data["status"] == "running"
    assert data["control"]["exposed_visitors"] == 2
    assert data["control"]["cta_clicks"] == 1
    assert data["treatment"]["exposed_visitors"] == 2
    assert data["treatment"]["cta_clicks"] == 0
    assert data["is_statistically_significant"] is False
    assert data["winning_variant"] is None


def test_health_liveness_and_readiness_success_and_failure(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.api.routes import health as health_routes

    liveness_resp = client.get("/api/health/liveness")
    assert liveness_resp.status_code == 200
    assert liveness_resp.json() == {"status": "alive"}

    # Readiness succeeds (HTTP 200) when PostgreSQL is connected
    monkeypatch.setattr(health_routes, "check_database_connection", lambda: "connected")
    ready_ok = client.get("/api/health/readiness")
    assert ready_ok.status_code == 200
    assert ready_ok.json() == {"status": "ready", "database": "connected"}

    # Readiness fails (HTTP 503) when database is unreachable and exposes no credentials
    monkeypatch.setattr(health_routes, "check_database_connection", lambda: "unreachable")
    ready_fail = client.get("/api/health/readiness")
    assert ready_fail.status_code == 503
    fail_body = ready_fail.json()
    assert fail_body["detail"] == {"status": "unready", "database": "unreachable"}
    assert "postgres" not in str(fail_body).lower() or "postgresql" not in str(fail_body).lower()
    assert "password" not in str(fail_body).lower()
    assert "127.0.0.1" not in str(fail_body)


def test_app_env_and_production_cors_validation(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core.config import Settings
    from pydantic import ValidationError

    # Invalid APP_ENV rejected explicitly
    monkeypatch.setenv("APP_ENV", "invalid_env")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)

    # Empty CORS_ORIGINS in production rejected
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("CORS_ORIGINS", "")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)

    # Wildcard in production rejected
    monkeypatch.setenv("CORS_ORIGINS", "*")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)

    # Localhost and 127.0.0.1 in production rejected
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:3000")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)

    monkeypatch.setenv("CORS_ORIGINS", "http://127.0.0.1:3000")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)

    # Explicit production HTTPS origin succeeds
    monkeypatch.setenv("CORS_ORIGINS", "https://careerlaunch.example.com")
    prod_settings = Settings(_env_file=None)
    assert prod_settings.app_env == "production"
    assert prod_settings.cors_origins == ["https://careerlaunch.example.com"]


def test_api_docs_enabled_in_development_and_disabled_in_production() -> None:
    from app.core.config import Settings

    dev_settings = Settings(_env_file=None, app_env="development")
    dev_app = create_app(settings=dev_settings)
    with TestClient(dev_app) as dev_client:
        assert dev_client.get("/docs").status_code == 200
        assert dev_client.get("/redoc").status_code == 200
        assert dev_client.get("/openapi.json").status_code == 200

    prod_settings = Settings(
        _env_file=None,
        app_env="production",
        cors_origins=["https://careerlaunch.example.com"],
    )
    prod_app = create_app(settings=prod_settings)
    with TestClient(prod_app) as prod_client:
        assert prod_client.get("/docs").status_code == 404
        assert prod_client.get("/redoc").status_code == 404
        assert prod_client.get("/openapi.json").status_code == 404

        # Credentialed CORS preflight preserved in production
        cors_resp = prod_client.options(
            "/api/admin/login",
            headers={
                "Origin": "https://careerlaunch.example.com",
                "Access-Control-Request-Method": "POST",
            },
        )
        assert cors_resp.status_code == 200
        assert cors_resp.headers.get("access-control-allow-origin") == "https://careerlaunch.example.com"
        assert cors_resp.headers.get("access-control-allow-credentials") == "true"


def test_admin_registrations_pagination_and_auth_enforcement(
    client: TestClient,
    db_session_factory: sessionmaker[Session],
) -> None:
    from app.services.admin_auth_service import create_admin_user

    # Unauthenticated pagination request rejected with 401
    unauth_resp = client.get("/api/admin/registrations?page=1&page_size=10")
    assert unauth_resp.status_code == 401

    with db_session_factory() as db:
        create_admin_user(
            db,
            username="pagadmin",
            email="pagadmin@careerlaunch.com",
            password="SecurePassword123!",
            full_name="Pagination Admin",
            role="admin",
        )

    # Create 3 student registrations
    for idx in range(1, 4):
        reg_resp = client.post(
            "/api/registrations",
            json={
                "full_name": f"Student {idx}",
                "email": f"student{idx}@college.edu",
                "college": "NIT Trichy",
                "course": "B.Tech CS",
                "graduation_year": 2027,
                "skills": ["Python"],
                "internship_id": None,
            },
        )
        assert reg_resp.status_code == 201

    login_resp = client.post(
        "/api/admin/login",
        json={"username_or_email": "pagadmin", "password": "SecurePassword123!"},
    )
    assert login_resp.status_code == 200

    # Page 1 with page_size=2
    page1 = client.get("/api/admin/registrations?page=1&page_size=2")
    assert page1.status_code == 200
    data1 = page1.json()
    assert data1["total_count"] == 3
    assert data1["total_pages"] == 2
    assert data1["has_next"] is True
    assert data1["current_page"] == 1
    assert len(data1["items"]) == 2

    # Page 2 with page_size=2
    page2 = client.get("/api/admin/registrations?page=2&page_size=2")
    assert page2.status_code == 200
    data2 = page2.json()
    assert data2["total_count"] == 3
    assert data2["total_pages"] == 2
    assert data2["has_next"] is False
    assert data2["current_page"] == 2
    assert len(data2["items"]) == 1

    # Maximum page_size=100 succeeds, page_size=101 rejected with 422
    assert client.get("/api/admin/registrations?page=1&page_size=100").status_code == 200
    assert client.get("/api/admin/registrations?page=1&page_size=101").status_code == 422


def test_rate_limiting_login_throttling_and_proxy_anti_spoofing(
    client: TestClient,
    db_session_factory: sessionmaker[Session],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from datetime import datetime, timedelta, timezone
    from app.core.config import get_settings
    from app.models.admin import AdminSession
    from app.services.admin_auth_service import create_admin_user, create_admin_session

    settings = get_settings()
    monkeypatch.setattr(settings, "rate_limit_login", 2)
    monkeypatch.setattr(settings, "rate_limit_registrations", 2)
    monkeypatch.setattr(settings, "rate_limit_analytics", 2)
    monkeypatch.setattr(settings, "trusted_proxies", ["127.0.0.1"])

    # 1. Login throttling + anti-spoofing: TestClient peer is "testclient" (untrusted proxy),
    # so changing X-Forwarded-For MUST NOT bypass rate limits!
    assert client.post(
        "/api/admin/login",
        json={"username_or_email": "nope", "password": "wrongpassword"},
        headers={"X-Forwarded-For": "198.51.100.1"},
    ).status_code == 401
    assert client.post(
        "/api/admin/login",
        json={"username_or_email": "nope", "password": "wrongpassword"},
        headers={"X-Forwarded-For": "198.51.100.2"},
    ).status_code == 401
    throttled_login = client.post(
        "/api/admin/login",
        json={"username_or_email": "nope", "password": "wrongpassword"},
        headers={"X-Forwarded-For": "198.51.100.3"},
    )
    assert throttled_login.status_code == 429
    assert "Retry-After" in throttled_login.headers

    # 2. Analytics rate limit enforcement
    monkeypatch.setattr(settings, "rate_limit_login", 20)
    with db_session_factory() as db:
        create_admin_user(
            db,
            username="rateadmin",
            email="rateadmin@careerlaunch.com",
            password="SecureAdminPassword123!",
            full_name="Rate Admin",
            role="admin",
        )

    client.post(
        "/api/admin/login",
        json={"username_or_email": "rateadmin", "password": "SecureAdminPassword123!"},
        headers={"Origin": "http://testserver", "Referer": "http://testserver/"},
    )
    assert client.get("/api/experiments/analytics", headers={"Origin": "http://testserver", "Referer": "http://testserver/"}).status_code == 200
    assert client.get("/api/experiments/analytics", headers={"Origin": "http://testserver", "Referer": "http://testserver/"}).status_code == 200
    throttled_analytics = client.get("/api/experiments/analytics", headers={"Origin": "http://testserver", "Referer": "http://testserver/"})
    assert throttled_analytics.status_code == 429
    client.cookies.clear()

    # 3. Registration rate limit enforcement
    base_reg = {
        "full_name": "Rate Test Student",
        "college": "NIT Surathkal",
        "course": "B.Tech CS",
        "graduation_year": 2027,
        "skills": ["Python"],
        "internship_id": None,
    }
    assert client.post("/api/registrations", json={**base_reg, "email": "rl1@edu.in"}).status_code == 201
    assert client.post("/api/registrations", json={**base_reg, "email": "rl2@edu.in"}).status_code == 201
    throttled_reg = client.post("/api/registrations", json={**base_reg, "email": "rl3@edu.in"})
    assert throttled_reg.status_code == 429
    assert "Retry-After" in throttled_reg.headers

    # 4. Verify non-admin role (403) and expired session (401)
    with db_session_factory() as db:
        student_role_user = create_admin_user(
            db,
            username="studentuser",
            email="studentuser@careerlaunch.com",
            password="StudentPassword123!",
            full_name="Student Role",
            role="student",
        )
        _, student_token = create_admin_session(db, admin_user=student_role_user, expire_hours=1)

        admin_user = create_admin_user(
            db,
            username="expadmin",
            email="expadmin@careerlaunch.com",
            password="AdminPassword123!",
            full_name="Expired Admin",
            role="admin",
        )
        exp_sess, exp_token = create_admin_session(db, admin_user=admin_user, expire_hours=1)
        sess_row = db.execute(select(AdminSession).where(AdminSession.id == exp_sess.id)).scalar_one()
        sess_row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()

    # Non-admin user receives 403 Forbidden
    non_admin_resp = client.get(
        "/api/admin/overview",
        headers={"Authorization": f"Bearer {student_token}"},
    )
    assert non_admin_resp.status_code == 403

    # Expired session receives 401 Unauthorized
    expired_resp = client.get(
        "/api/admin/overview",
        headers={"Authorization": f"Bearer {exp_token}"},
    )
    assert expired_resp.status_code == 401


def test_get_client_ip_trusted_proxy_anti_spoofing() -> None:
    from types import SimpleNamespace
    from app.core.rate_limiter import get_client_ip

    # Direct client spoofing X-Forwarded-For -> ignored, uses peer IP
    untrusted_req = SimpleNamespace(
        client=SimpleNamespace(host="203.0.113.50"),
        headers={"x-forwarded-for": "1.2.3.4"},
    )
    assert get_client_ip(untrusted_req, trusted_proxies=["10.0.0.0/8", "127.0.0.1"]) == "203.0.113.50"

    # Trusted proxy appending true client IP after spoofed left-side header -> picks rightmost untrusted IP
    trusted_req = SimpleNamespace(
        client=SimpleNamespace(host="10.0.0.5"),
        headers={"x-forwarded-for": "1.2.3.4, 198.51.100.77, 10.0.0.2"},
    )
    assert get_client_ip(trusted_req, trusted_proxies=["10.0.0.0/8", "127.0.0.1"]) == "198.51.100.77"


def test_operational_error_returns_503_without_leaking_details(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from sqlalchemy.exc import OperationalError
    from app.services import internship_service

    def raise_conn_refused(*_args: object, **_kwargs: object) -> object:
        raise OperationalError("SELECT 1", {}, Exception("connection to 127.0.0.1:5432 refused"))

    monkeypatch.setattr(internship_service, "list_internships", raise_conn_refused)
    resp = client.get("/api/internships")
    assert resp.status_code == 503
    body = resp.json()
    assert body["detail"] == "Database service is currently unavailable. Please try again shortly."
    assert "127.0.0.1" not in str(body)
    assert "5432" not in str(body)


def test_cloud_sql_runtime_and_admin_database_urls() -> None:
    from app.core.config import Settings

    s = Settings(
        _env_file=None,
        database_url="postgresql+psycopg2://local@127.0.0.1:5432/localdb",
        sql_host="/app/cloudsql/proj:region:inst",
        sql_db_name="cloud_sql_development_database",
        sql_user="ai_studio_app_user",
        sql_password="app_secret_placeholder",
        sql_admin_user="ai_studio_admin",
        sql_admin_password="admin_secret_placeholder",
    )
    runtime_url = s.build_database_url()
    admin_url = s.build_admin_database_url()
    assert runtime_url.username == "ai_studio_app_user"  # type: ignore[union-attr]
    assert runtime_url.host == "/app/cloudsql/proj:region:inst"  # type: ignore[union-attr]
    assert runtime_url.database == "cloud_sql_development_database"  # type: ignore[union-attr]
    assert admin_url.username == "ai_studio_admin"  # type: ignore[union-attr]
    assert admin_url.host == "/app/cloudsql/proj:region:inst"  # type: ignore[union-attr]


