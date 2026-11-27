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

### Frontend (`frontend/.env`)

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Base URL for FastAPI requests | `http://localhost:8000` |
