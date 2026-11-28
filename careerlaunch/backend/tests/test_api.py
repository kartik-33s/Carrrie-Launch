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


def test_list_internships_filters_and_excludes_inactive_by_default(client: TestClient) -> None:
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

    # include_inactive=true includes archived listing
    with_inactive = client.get("/api/internships", params={"include_inactive": "true"})
    assert with_inactive.status_code == 200
    assert with_inactive.json()["total"] == len(INITIAL_INTERNSHIPS) + 1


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
    all_internships = client.get("/api/internships", params={"include_inactive": "true"}).json()["items"]
    inactive = next(item for item in all_internships if item["is_active"] is False)
    inactive_resp = client.post(
        "/api/registrations",
        json={
            "full_name": "Riya Patel",
            "email": "riya@college.edu",
            "college": "BITS Pilani",
            "course": "B.E. CS",
            "graduation_year": 2027,
            "skills": ["Python"],
            "internship_id": inactive["id"],
        },
    )
    assert inactive_resp.status_code == 400


def test_admin_overview_and_registrations_endpoints(client: TestClient) -> None:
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
            "experiment_identity": "33333333-3333-4333-8333-333333333333",
        },
    )

    overview_resp = client.get("/api/admin/overview")
    assert overview_resp.status_code == 200
    overview = overview_resp.json()
    assert overview["total_internships"] == len(INITIAL_INTERNSHIPS) + 1
    assert overview["active_internships"] == len(INITIAL_INTERNSHIPS)
    assert overview["total_registrations"] == 1
    assert overview["total_users"] == 1

    regs_resp = client.get("/api/admin/registrations")
    assert regs_resp.status_code == 200
    regs = regs_resp.json()
    assert len(regs) == 1
    assert regs[0]["full_name"] == "Meera Iyer"
    assert regs[0]["internship_id"] == target["id"]
    assert regs[0]["internship_title"] == target["title"]
    assert regs[0]["company_name"] == target["company"]


def test_experiment_analytics_unconfigured_returns_safe_unavailable(client: TestClient) -> None:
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
