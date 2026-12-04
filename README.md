# Mobile Service Manager

Booking, client and reminder app for solo mobile service businesses (valeters, groomers,
cleaners and other trades that work at the customer's address).

- **Backend:** Django 5 + Django REST Framework, PostgreSQL, Celery + Redis
- **Frontend:** React + TypeScript (Vite), TanStack Query, Tailwind CSS
- **Tests:** pytest-django, Vitest + Testing Library; CI on GitHub Actions

## Prerequisites

- Python 3.12+
- Node.js 20+ (22 recommended)
- Docker Desktop
- Git

## First-time setup

```bash
# 1. Start Postgres and Redis
docker compose up -d

# 2. Backend
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env               # then set SECRET_KEY (see the comment in the file)
python manage.py migrate
python manage.py createsuperuser   # your own admin login
pytest                             # all tests should pass

# 3. Frontend (in a second terminal)
cd frontend
npm install
npm test                           # all tests should pass

# 4. Git hooks (from the repo root, with the venv active)
pre-commit install
```

## Running it day to day

```bash
docker compose up -d                                   # Postgres + Redis
cd backend && source .venv/bin/activate && python manage.py runserver   # API on :8000
cd frontend && npm run dev                             # app on http://localhost:5173
cd backend && celery -A config worker -l info          # background jobs (from milestone 6)
```

Open http://localhost:5173. You should see **API connected**. The Django admin is at
http://localhost:5173/admin/ (proxied to Django).

## Useful commands

| Task | Command |
| --- | --- |
| Backend tests | `cd backend && pytest` |
| Backend lint and format | `cd backend && ruff check . && ruff format .` |
| New migration after changing a model | `cd backend && python manage.py makemigrations` |
| Frontend tests | `cd frontend && npm test` |
| Frontend lint and types | `cd frontend && npm run lint && npm run typecheck` |
| Reset the local database | `docker compose down -v && docker compose up -d && python manage.py migrate` |

## Project layout

```
backend/
  config/            settings, URLs, Celery app
  apps/core/         health check and shared helpers
  apps/accounts/     custom User model (email login)
frontend/
  src/api/           fetch wrapper (session cookie + CSRF)
  src/               React app
docker-compose.yml   local Postgres + Redis
.github/workflows/   CI
```

## Ground rules

- Every API view requires login unless it deliberately opts out.
- Every query is scoped to the logged-in user's business (from milestone 2).
- Money is stored in whole pence; times are stored in UTC and shown in the business's timezone.
- Migrations are committed. Secrets live in `.env`, which is never committed.
