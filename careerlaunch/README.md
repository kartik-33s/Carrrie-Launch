# CareerLaunch — Internship Discovery Platform

CareerLaunch is a full-stack internship discovery platform built with React, TypeScript, Vite, Tailwind CSS, FastAPI, PostgreSQL, and Flagsmith.

This repository is initialized with the foundational monorepo structure, frontend and backend application scaffolding, CORS configuration, and the `/api/health` endpoint.

## Project Structure

```text
careerlaunch/
├── backend/                  # Python FastAPI service (port 8000)
│   ├── app/
│   │   ├── api/
│   │   │   ├── routes/
│   │   │   │   └── health.py # GET /api/health endpoint
│   │   │   └── router.py     # Central API router
│   │   ├── core/
│   │   │   └── config.py     # Environment & CORS configuration
│   │   ├── schemas/
│   │   │   └── health.py     # Response models
│   │   └── main.py           # FastAPI app factory
│   ├── .env.example
│   └── requirements.txt
├── frontend/                 # React + TypeScript + Vite + Tailwind CSS (port 5173)
│   ├── src/
│   │   ├── components/       # Modular UI components
│   │   ├── pages/            # Page views
│   │   ├── services/         # API client & endpoint services
│   │   ├── types/            # Shared TypeScript interfaces
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── docs/                     # Architecture and setup documentation
├── scripts/                  # Development helper scripts
├── .gitignore
└── README.md
```

## Prerequisites

- **Node.js** 20+ and **npm** 10+
- **Python** 3.11+ with `pip` and `venv`

## Installation

### 1. Backend Setup (`backend/`)

```bash
cd careerlaunch/backend
python3 -m venv .venv
source .venv/bin/activate   # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

### 2. Frontend Setup (`frontend/`)

```bash
cd careerlaunch/frontend
npm install
cp .env.example .env
```

## Running the Applications

Open two terminal windows from the `careerlaunch/` directory:

### Terminal 1 — Start the FastAPI Backend (port 8000)

```bash
cd careerlaunch/backend
source .venv/bin/activate   # On Windows: .venv\Scripts\activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Health check endpoint: `http://localhost:8000/api/health`
- Interactive OpenAPI docs: `http://localhost:8000/docs`

### Terminal 2 — Start the Vite Frontend (port 5173)

```bash
cd careerlaunch/frontend
npm run dev
```

- Frontend URL: `http://localhost:5173`

### Optional Combined Dev Script (Linux/macOS)

```bash
cd careerlaunch
chmod +x scripts/dev.sh
./scripts/dev.sh
```

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Default |
| --- | --- | --- |
| `APP_NAME` | API display title | `CareerLaunch API` |
| `APP_ENV` | Runtime environment (`development`, `production`) | `development` |
| `API_HOST` | Bind host for uvicorn | `0.0.0.0` |
| `API_PORT` | Bind port for uvicorn | `8000` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `DATABASE_URL` | Full PostgreSQL connection string (optional if `POSTGRES_*` vars are set) | `""` |
| `POSTGRES_HOST` | PostgreSQL server host | `localhost` |
| `POSTGRES_PORT` | PostgreSQL server port | `5432` |
| `POSTGRES_DB` | PostgreSQL database name | `careerlaunch` |
| `POSTGRES_USER` | PostgreSQL username | `""` |
| `POSTGRES_PASSWORD` | PostgreSQL password | `""` |

### Frontend (`frontend/.env`)

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Base URL for FastAPI requests | `http://localhost:8000` |
| `VITE_FLAGSMITH_ENVIRONMENT_ID` | Flagsmith Client-side Environment Key | `""` |

## Flagsmith Experimentation Setup

1. In Flagsmith, open your project and select your environment (e.g. **Development**).
2. Go to **Environment Settings -> SDK Keys** and copy the **Client-side Environment Key** (never use a Server-side or Admin API key in frontend code).
3. Add it to `careerlaunch/frontend/.env`:
   ```env
   VITE_FLAGSMITH_ENVIRONMENT_ID=<your-client-side-environment-key>
   ```
4. Create a multivariate feature flag named `internship_headline` with:
   - Control (50%): `Find Your Next Internship`
   - Treatment (50%): `Launch Your Career with the Right Internship`

### Development QA Traffic Generator (`scripts/qa_traffic.py`)

Install the Flagsmith Python SDK (`flagsmith>=6.3.0`) and run the QA traffic script strictly against the **Development** environment:

```bash
pip install -r careerlaunch/scripts/requirements.txt
export FLAGSMITH_ENV=development
export FLAGSMITH_DEV_ENVIRONMENT_KEY=<your-development-environment-key>

python3 careerlaunch/scripts/qa_traffic.py \
  --env development \
  --visitors 50 \
  --cta-rate 35 \
  --signup-rate 12 \
  --min-delay 0.05 \
  --max-delay 0.25
```

- The script refuses to run if `--env` or ambient environment variables indicate `production` or if the key matches `FLAGSMITH_PROD_ENVIRONMENT_KEY`.
- Verify exposures (`$flag_exposure`), `cta_clicked`, and `signup_completed` events in Flagsmith under **Experiments → CareerLaunch Headline Experiment** (Development environment) and in the CareerLaunch **Experiment Analytics** page (`#/analytics`).


## Database Setup & Migrations (PostgreSQL + Alembic)

1. Create a PostgreSQL database (for example, `careerlaunch`) and configure `DATABASE_URL` or `POSTGRES_*` credentials in `careerlaunch/backend/.env`.
2. Apply migrations from `careerlaunch/backend/`:

```bash
cd careerlaunch/backend
source .venv/bin/activate
alembic upgrade head
```

3. *(Optional)* Seed sample internship listings:

```bash
python -m app.db.seed
```

4. Generate a new migration after future model changes:

```bash
alembic revision --autogenerate -m "describe_change"
alembic upgrade head
```

## Implemented API Endpoints

- `GET /api/health` — Service and PostgreSQL health check
- `GET /api/internships` — List internships with optional `search`, `location`, `category`, and `internship_type` query parameters
- `GET /api/internships/{id}` — Retrieve internship details by ID
- `POST /api/registrations` — Create student user & registration (prevents duplicate emails with `409 Conflict`)
- `GET /api/admin/overview` — Aggregate internship, user, and registration counts
- `GET /api/admin/registrations` — Recent student registrations with user and internship details

