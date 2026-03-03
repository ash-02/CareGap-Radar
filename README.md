# CareGap Radar

CareGap Radar is a student-project-sized AI demo that turns Apple Health-style wearable signals into simple care alerts. The core idea is straightforward: compare today’s metrics to a recent baseline, score the risk, and use an LLM to generate a short clinician-style briefing.

## Stack

- Frontend: Next.js App Router, TypeScript, Tailwind CSS
- Backend: FastAPI, SQLAlchemy, Alembic
- Database: PostgreSQL
- Local runtime: Docker Compose

## Repo Layout

```text
.
├── backend
│   ├── alembic
│   ├── app
│   │   ├── agents
│   │   ├── auth
│   │   ├── core
│   │   ├── models
│   │   ├── routers
│   │   ├── schemas
│   │   └── services
│   └── tests
├── frontend
│   ├── app
│   ├── components
│   └── lib
├── docker-compose.yml
└── .env.example
```

## Core Demo

- Synthetic wearable dataset
- Patient timeline view
- Alert generation pipeline
- LLM-powered clinical briefing
- Step-by-step agent walkthrough

## Optional Technical Extras

These are still included in the repo, but they are not necessary for the main project walkthrough:

- JWT auth with multiple roles
- stored audit logs and agent traces
- policy editing
- CSV upload
- debug metrics page

## Environment

Copy the root env template if you want custom values:

```bash
cp .env.example .env
```

Main demo user bootstrapped on backend startup:

- `admin@caregap.local` / `admin123`

## Run Locally

```bash
docker compose up --build
```

Services:

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend API: [http://localhost:8000](http://localhost:8000)
- API docs: [http://localhost:8000/docs](http://localhost:8000/docs)

## Demo Flow

1. Open [http://localhost:3000/login](http://localhost:3000/login) and sign in as `admin@caregap.local`.
2. Open `/admin` once and click `Seed dataset`.
3. The app will automatically evaluate the latest seeded day for each patient and create alerts.
4. Open `/alerts` and inspect one of the generated alerts.
5. Review:
   - the signal summary
   - the LLM briefing
   - the agent walkthrough

## Main Routes

- `/patients`
- `/patients/[id]`
- `/alerts`
- `/alerts/[id]`
- `/agents-lab`
- `/admin`

Optional debug route:

- `/compliance`

## CSV Upload Format

```csv
patient_external_id,date,sleep_hours,resting_hr,hrv,steps
CGR-001,2026-02-20,6.2,74,30,4200
```

## Tests

Run the backend tests inside the container:

```bash
docker compose exec backend pytest
```

Included coverage:

- risk scoring
- policy gating
- agent run and audit persistence

## Notes

- Synthetic data only. No PHI is included.
- LLM support is included. Set `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` to generate live briefings with Claude.
- If `LLM_PROVIDER=none`, briefing generation still runs through the Clinical Briefing Agent using a deterministic template.
- Prompt logging is controlled by policy via `log_prompts`.
