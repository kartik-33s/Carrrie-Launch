# CareerLaunch Architecture Overview (Initial Foundation)

## Services

1. **Frontend (`frontend/`)**
   - React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (`@tailwindcss/vite`).
   - Runs on `http://localhost:5173` in development.
   - Communicates with the backend via `VITE_API_BASE_URL` (`http://localhost:8000`).

2. **Backend (`backend/`)**
   - Python FastAPI service running via Uvicorn on `http://localhost:8000`.
   - Configured with `CORSMiddleware` to accept requests from `http://localhost:5173` and `http://127.0.0.1:5173`.
   - Exposes `GET /api/health` for service verification.

## Planned Next Phases

- PostgreSQL schema and SQLAlchemy / migration layer for internship listings and saved roles.
- Flagsmith integration for feature flags and ranking experiments.
