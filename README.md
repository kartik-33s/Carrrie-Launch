# CareerLaunch — Production-Ready Internship Discovery Platform

CareerLaunch is an enterprise-grade, full-stack internship discovery and student registration platform built for high-performance delivery on **Google Cloud Run** and **Google AI Studio**.

It features an interactive React frontend, a high-throughput Python FastAPI backend, managed **Google Cloud SQL PostgreSQL** (`asia-southeast1`), automated **Alembic** database migrations, server-side admin authentication, and Bayesian headline A/B experimentation powered by **Flagsmith Cloud**.

---

## Table of Contents

- [1. Platform Overview & Key Capabilities](#1-platform-overview--key-capabilities)
- [2. System Architecture](#2-system-architecture)
- [3. Technology Stack](#3-technology-stack)
- [4. Monorepo Project Structure](#4-monorepo-project-structure)
- [5. Environment Variables & Secret Management](#5-environment-variables--secret-management)
- [6. Development Workflow](#6-development-workflow)
- [7. Production Build & Supervised Deployment](#7-production-build--supervised-deployment)
- [8. Database Management & Migrations](#8-database-management--migrations)
- [9. Application Security & API Defense-in-Depth](#9-application-security--api-defense-in-depth)
- [10. Flagsmith Experimentation & Analytics](#10-flagsmith-experimentation--analytics)
- [11. API Reference](#11-api-reference)
- [12. Verification & Testing Suite](#12-verification--testing-suite)
- [13. Disaster Recovery & PITR Runbook](#13-disaster-recovery--pitr-runbook)

---

## 1. Platform Overview & Key Capabilities

- **Student Discovery & Filtering**: Search and filter internship postings by keywords, location (e.g. Remote, Hybrid, On-site), category (Software Engineering, Data Science, Product, Design), and internship type.
- **Student Registration & Deduplication**: High-integrity registration flow linking applicant profiles with target internships, enforcing email uniqueness (HTTP 409 Conflict) and foreign-key referential integrity.
- **Admin Dashboard**: Real-time overview of active listings, student registration queues, applicant profiles, and administrative session management.
- **Experiment Analytics**: Real-time Bayesian A/B testing dashboard displaying visitor exposure funnels, Click-Through Rates (CTR), registration conversions, lift calculations, and statistical significance indicators.
- **Google Cloud SQL Integration**: Production connectivity to Google Cloud SQL PostgreSQL hosted in `asia-southeast1` using the Cloud SQL Auth Proxy Unix domain socket (`/app/cloudsql`).

---

## 2. System Architecture

CareerLaunch implements **Architecture A**: a single-container production architecture supervised by Node.js, fulfilling Google Cloud Run and Google AI Studio container constraints.

```
                    Internet / Browser
                           │
                           ▼ (HTTP/HTTPS :$PORT)
┌─────────────────────────────────────────────────────────────┐
│  Single Production Container (Cloud Run / AI Studio)        │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │ Express Production Server (server.js / server.ts)     │  │
│  │                                                       │  │
│  │ • Binds 0.0.0.0:${PORT:-3000}                         │  │
│  │ • Static asset serving with immutable caching         │  │
│  │ • Streaming gzip compression                          │  │
│  │ • React SPA HTML5 client-side fallback routing        │  │
│  │ • Baseline HTTP security headers (CSP, HSTS, CORS)    │  │
│  │ • Non-leaking /api reverse proxy to FastAPI backend   │  │
│  └──────────────────────────┬────────────────────────────┘  │
│                             │ Streaming HTTP/1.1 Proxy      │
│                             ▼ (127.0.0.1:8001)              │
│  ┌───────────────────────────────────────────────────────┐  │
│  │ Supervised FastAPI Child Process (Uvicorn)            │  │
│  │                                                       │  │
│  │ • Managed lifecycle with graceful SIGTERM forwarding  │  │
│  │ • In-memory rate limiting & anti-spoofing IP tracking │  │
│  │ • Session authentication with bcrypt password hashing │  │
│  │ • CSRF origin validation                              │  │
│  │ • SQLAlchemy 2.0 with connection pool recycling       │  │
│  └──────────────────────────┬────────────────────────────┘  │
│                             │ Unix Domain Socket            │
│                             ▼ (/app/cloudsql/...)           │
└─────────────────────────────┼───────────────────────────────┘
                              ▼
        ┌───────────────────────────────────────────┐
        │ Google Cloud SQL PostgreSQL               │
        │ Region: asia-southeast1                   │
        │ • 8 initial seed internships preserved    │
        │ • 1 initial admin record                  │
        │ • Automated backups & PITR WAL enabled    │
        └───────────────────────────────────────────┘
```

### Key Architectural Highlights
1. **Zero Vite Dev Server in Production**: Vite is strictly a build-time compiler. Production serves static pre-compiled bundles via Express.
2. **Supervised Child Process**: Express launches and monitors FastAPI via `careerlaunch/backend/.venv/bin/uvicorn` on loopback `127.0.0.1:8001`, probes `/api/health/liveness` before opening ingress traffic, and drains requests gracefully on shutdown (30s timeout).
3. **Route-Level Code Splitting**: Admin and analytics dashboards are dynamically imported (`React.lazy` + `Suspense`), ensuring student visitors never download administrator bundles.

---

## 3. Technology Stack

### Frontend
- **Framework**: React 19, TypeScript
- **Bundler & Tooling**: Vite 8, Tailwind CSS, Lucide Icons
- **Testing**: Vitest, React Testing Library, JSDOM

### Backend
- **Framework**: Python 3.11+, FastAPI, Starlette
- **ASGI Server**: Uvicorn (supervised child process with `--proxy-headers`)
- **ORM & Database**: SQLAlchemy 2.0, Psycopg2-binary, Pydantic v2
- **Schema Migrations**: Alembic
- **Testing & Quality**: Pytest, Pytest-AnyIO, Ruff

### Infrastructure & Cloud
- **Cloud Provider**: Google Cloud Platform (Cloud Run, Google AI Studio)
- **Database Engine**: Google Cloud SQL PostgreSQL (`asia-southeast1`)
- **Experimentation Engine**: Flagsmith Cloud Bayesian Experimentation
- **Containerization & CI/CD**: Docker, Docker Compose, Jenkinsfile

---

## 4. Monorepo Project Structure

```text
/app/applet/
├── package.json                   # Root package: build pipeline, dependencies, and start scripts
├── server.ts                      # Production Express supervisor & reverse proxy
├── server.js                      # Compiled production server bundle (esbuild ESM)
├── vite.config.ts                 # Root Vite configuration with proxying
├── vitest.config.ts               # Frontend test configuration
├── tsconfig.json                  # Root TypeScript configuration
├── dev-runner.ts                  # Development orchestrator (FastAPI + Vite dev server)
├── docs/
│   └── cloudsql-backup-recovery.md # Cloud SQL backup policies, role separation & PITR runbook
├── careerlaunch/
│   ├── backend/
│   │   ├── app/
│   │   │   ├── api/
│   │   │   │   ├── routes/
│   │   │   │   │   ├── admin.py         # Admin authentication & dashboard endpoints
│   │   │   │   │   ├── experiments.py   # Flagsmith experiment analytics proxy
│   │   │   │   │   ├── health.py        # /api/health/liveness & /api/health/readiness
│   │   │   │   │   ├── internships.py   # Catalog query & detail endpoints
│   │   │   │   │   └── registrations.py # Student registration submission endpoint
│   │   │   │   ├── deps.py              # Auth, CSRF, rate-limiting & DB dependencies
│   │   │   │   └── router.py            # Central FastAPI APIRouter
│   │   │   ├── core/
│   │   │   │   ├── config.py            # Pydantic Settings with production validation
│   │   │   │   ├── rate_limiter.py      # IP rate limiting with proxy anti-spoofing
│   │   │   │   └── security.py          # Bcrypt hashing, token generation & password complexity
│   │   │   ├── db/
│   │   │   │   ├── base.py              # DeclarativeBase definition
│   │   │   │   ├── seed.py              # Idempotent seed data for internships
│   │   │   │   └── session.py           # Engine lifecycle, pool recycling & connect timeouts
│   │   │   ├── models/                  # SQLAlchemy ORM models (Internship, User, Registration, AdminUser)
│   │   │   ├── schemas/                 # Pydantic request/response validation schemas
│   │   │   ├── services/                # Business logic (admin_auth, internships, registrations, analytics)
│   │   │   └── main.py                  # FastAPI factory & exception handlers
│   │   ├── alembic/                     # Database migration revisions & configuration
│   │   │   └── versions/
│   │   │       ├── 0001_initial_schema.py
│   │   │       └── 0002_admin_authentication.py
│   │   ├── scripts/
│   │   │   ├── create_admin.py          # CLI script to provision administrator accounts
│   │   │   ├── entrypoint.sh            # Container entrypoint for standalone Docker runs
│   │   │   └── migrate.py               # Pre-start migration runner
│   │   ├── tests/                       # Pytest test suite & container infra tests
│   │   ├── pyproject.toml               # Ruff & Pytest configuration
│   │   └── requirements.txt             # Python runtime dependencies
│   └── frontend/
│       ├── src/
│       │   ├── components/              # Modular UI components (navbar, layout, analytics, forms)
│       │   ├── pages/                   # Application pages (Home, Internships, Admin, Analytics)
│       │   ├── services/                # API client, admin service, internship service, analytics
│       │   ├── types/                   # TypeScript domain models
│       │   ├── utils/                   # Statistical metrics & calculation helpers
│       │   ├── App.tsx                  # Root application router with code splitting
│       │   └── main.tsx                 # React entry point
│       ├── index.html                   # HTML entry point with metadata
│       └── package.json                 # Frontend package manifest
└── .env.example                         # Environment configuration template
```

---

## 5. Environment Variables & Secret Management

### Security Rule
**Backend secrets are NEVER exposed to the frontend bundle.** The build script explicitly unsets backend-only credentials (`FLAGSMITH_API_TOKEN`, `SQL_PASSWORD`, `SQL_ADMIN_PASSWORD`, etc.) before bundling client assets.

### Core Variables

| Variable | Scope | Description | Default / Example |
| :--- | :--- | :--- | :--- |
| `PORT` | Node.js | Container listening port (injected by Cloud Run) | `3000` (or `8080`) |
| `INTERNAL_BACKEND_PORT` | Node.js | Loopback port for supervised FastAPI child process | `8001` |
| `APP_ENV` | Backend | Environment mode (`development`, `testing`, `production`) | `production` |
| `SQL_HOST` | Backend | Cloud SQL Unix socket path or TCP host | `/app/cloudsql/...` |
| `SQL_DB_NAME` | Backend | Database name | `careerlaunch` |
| `SQL_USER` | Backend | Least-privileged application runtime user | `careerlaunch_app` |
| `SQL_PASSWORD` | Backend | Application runtime user password | *(secret)* |
| `SQL_ADMIN_USER` | Migration | Privileged database user for Alembic migrations | `careerlaunch_admin` |
| `SQL_ADMIN_PASSWORD` | Migration | Privileged database user password | *(secret)* |
| `FLAGSMITH_API_TOKEN` | Backend | Flagsmith Management API Token for warehouse analytics | *(secret)* |
| `FLAGSMITH_ENVIRONMENT_KEY` | Backend | Flagsmith Environment Key (server-side) | `ser....` |
| `VITE_FLAGSMITH_ENVIRONMENT_ID` | Frontend | Flagsmith Client-side Environment ID | `...` |
| `VITE_API_BASE_URL` | Frontend | API base URL (empty string or `/` for same-origin proxy) | `/` |
| `CORS_ORIGINS` | Backend | Allowed CORS origins (strict URLs in production, no wildcards) | `https://your-domain.com` |
| `TRUSTED_PROXIES` | Backend | Trusted reverse proxy IPs for anti-spoofing client IP | `127.0.0.1,::1` |
| `ADMIN_SESSION_COOKIE_SECURE` | Backend | Enforce `Secure` attribute on admin session cookie | `true` in production |

---

## 6. Development Workflow

### Starting the Integrated Development Server
During development, `dev-runner.ts` concurrently manages FastAPI on port 8001 and Vite with Hot Module Replacement (HMR) on port 3000:

```bash
npm run dev
```

- **Frontend Application**: `http://localhost:3000`
- **FastAPI Backend**: `http://127.0.0.1:8001`
- **FastAPI Swagger Docs**: `http://127.0.0.1:8001/docs` (available in development mode)

---

## 7. Production Build & Supervised Deployment

### Step 1: Compile Application
The build command compiles both the React frontend and the Express supervisor server:

```bash
npm run build
```

This performs:
1. Stripping all backend secrets from the Vite environment.
2. Generating optimized client chunks in `dist/` with asset hashing.
3. Bundling `server.ts` into a lightweight, standalone `server.js` via `esbuild`.

### Step 2: Launch Production Server
```bash
npm start
# or: node server.js
```

### Production Runtime Behavior
- **Liveness & Readiness**: FastAPI is spawned and checked at `/api/health/liveness` before Express begins accepting requests.
- **Static Assets**: Files in `dist/assets/` are served with `Cache-Control: public, max-age=31536000, immutable`.
- **HTML Entry**: `index.html` is served with `Cache-Control: no-store, no-cache, must-revalidate`.
- **API Proxy**: All `/api/*` requests are streamed directly to FastAPI without buffering, preserving status codes, headers, and cookies.

---

## 8. Database Management & Migrations

CareerLaunch uses **Google Cloud SQL PostgreSQL** in `asia-southeast1`.

### Least-Privilege Role Separation
- **Runtime User (`SQL_USER`)**: Has `SELECT`, `INSERT`, `UPDATE`, `DELETE` on tables and sequence usage. Prohibited from running DDL (`CREATE`, `DROP`, `ALTER`).
- **Migration User (`SQL_ADMIN_USER`)**: Used only during pre-deployment Alembic migrations.

### Alembic Migration History
1. `0001_initial_schema`:
   - `users`: Student profile records.
   - `internship_listings`: Internship posting catalog.
   - `registrations`: Applications connecting students with internships.
2. `0002_admin_authentication`:
   - `admin_users`: Administrator credentials and roles.
   - `admin_sessions`: Server-side session tokens with SHA-256 hashing.

### Running Migrations Manually
```bash
cd careerlaunch/backend
source .venv/bin/activate
alembic upgrade head
```

### Provisioning an Administrator Account
To create a new administrator account with complexity validation (minimum 12 characters, uppercase, lowercase, numbers/symbols):

```bash
python careerlaunch/backend/scripts/create_admin.py \
  --username admin \
  --email admin@careerlaunch.com \
  --name "CareerLaunch Administrator" \
  --password "YourSecurePassword123!"
```

---

## 9. Application Security & API Defense-in-Depth

1. **Authentication & Session Security**:
   - Passwords hashed using `bcrypt` with 12 salt rounds.
   - Raw session tokens generated with `secrets.token_urlsafe(48)` (256+ bits of entropy).
   - Only SHA-256 hashes of session tokens stored in the database.
   - Sessions expire after 12 hours and are revoked on logout.
2. **CSRF Protection**:
   - `verify_csrf_origin` validates `Origin` and `Referer` headers on all state-changing endpoints (`POST`, `PUT`, `DELETE`).
   - Missing origin/referer rejected with HTTP 403 in production.
3. **Anti-Spoofing Rate Limiting**:
   - Enforces sliding-window rate limiting per IP address.
   - Client IPs resolved by walking `X-Forwarded-For` from right to left, stripping only verified entries from `TRUSTED_PROXIES`.
4. **Access Control**:
   - Inactive internship listings (`include_inactive=true`) require valid admin credentials.
   - Experiment analytics (`/api/experiments/analytics`) restricted to authenticated administrators.
5. **Database Connection Hardening**:
   - `pool_pre_ping=True` drops terminated socket connections.
   - `pool_recycle=1800` refreshes connections every 30 minutes.
   - `connect_timeout=10` prevents hung requests.

---

## 10. Flagsmith Experimentation & Analytics

CareerLaunch runs a live multivariate A/B experiment on the homepage headline:
- **Feature Key**: `internship_headline`
- **Control**: `Find Your Next Internship`
- **Treatment**: `Launch Your Career with the Right Internship`

### Bayesian Metrics Funnel
1. **Exposure Event**: Tracked on homepage view with unique visitor UUID.
2. **Primary Metric (`cta_clicked`)**: Conversion when clicking "Explore Internships".
3. **Secondary Metric (`signup_completed`)**: Conversion upon registration submission.

### Production Analytics Caching
`GET /api/experiments/analytics` queries the Flagsmith Management API with a **60-second in-memory cache** to prevent external rate limiting. If Flagsmith credentials are not configured, the frontend gracefully falls back to session-local descriptive metrics without fabricating numbers.

---

## 11. API Reference

### Health Endpoints
- `GET /api/health/liveness` — Returns HTTP 200 `{"status": "alive"}` for container liveness probes.
- `GET /api/health/readiness` — Returns HTTP 200 `{"status": "ready", "database": "connected"}` verifying database connectivity.

### Catalog Endpoints
- `GET /api/internships` — Query active internships with filters (`search`, `location`, `category`, `internship_type`).
  - *Query Parameter*: `include_inactive=true` (Requires administrator authentication; returns HTTP 401 if unauthenticated).
- `GET /api/internships/{id}` — Fetch a specific listing by ID.

### Student Registration
- `POST /api/registrations` — Register student for general discovery or an internship. Protected by CSRF validation and rate limiting.

### Administrator Endpoints
- `POST /api/admin/login` — Authenticate admin credentials and issue secure session cookie.
- `POST /api/admin/logout` — Revoke active session and clear cookie.
- `GET /api/admin/me` — Return current authenticated admin profile.
- `GET /api/admin/overview` — Overview metrics (total internships, registrations, users).
- `GET /api/admin/registrations` — Paginated list of student registrations.

### Experimentation
- `GET /api/experiments/analytics` — Return Flagsmith Bayesian analytics (Admin authentication required; cached for 60s).

---

## 12. Verification & Testing Suite

All tests must pass cleanly before any production deployment.

### Run All Tests

```bash
# 1. Frontend Unit & Integration Tests (Vitest)
npx vitest run

# 2. Backend Unit & Security Tests (Pytest)
careerlaunch/backend/.venv/bin/pytest careerlaunch/backend/tests

# 3. Backend Linter (Ruff)
careerlaunch/backend/.venv/bin/ruff check careerlaunch/backend

# 4. Frontend Type Check
npx tsc --noEmit

# 5. Production Build Verification
npm run build
```

---

## 13. Disaster Recovery & PITR Runbook

A complete disaster recovery guide is maintained in [`docs/cloudsql-backup-recovery.md`](docs/cloudsql-backup-recovery.md).

### Quick Point-In-Time Recovery (PITR) Procedure
If accidental data corruption occurs, restore to a specific UTC timestamp without modifying the live instance:

```bash
gcloud sql instances clone <SOURCE_INSTANCE_NAME> <RECOVERY_INSTANCE_NAME> \
  --point-in-time "2026-11-29T03:15:00.000000Z" \
  --project "<PROJECT_ID>"
```

Inspect and verify the clone, then repoint application traffic via Cloud Run environment variables.
