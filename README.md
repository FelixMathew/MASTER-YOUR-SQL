# SQL Mastery Lab

An interactive, full-stack SQL & PostgreSQL learning platform designed to take absolute beginners to advanced database engineers through live database visualization, real PostgreSQL query execution, hands-on practice problems, multi-format quizzes, interview prep, and 5 real-world projects.

---

## Core Architecture

- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Framer Motion, CodeMirror 6 (`@codemirror/lang-sql` PostgreSQL dialect), Recharts, Zustand, React Router.
- **Backend (`backend/`)**: Python 3.11, FastAPI, SQLAlchemy 2, Alembic migrations, Pydantic, `psycopg2-binary`, `sqlglot` AST security guard, `sqlparse`.
- **Database (`database/`)**:
  - **Application Database (`sql_mastery_app`)**: Stores learners, lesson progress, practice submissions, quiz attempts, saved queries, query history, and project checkpoints.
  - **Isolated Practice Database (`sql_mastery_practice`)**: Contains 6 seeded relational datasets (`trail_base`, `ecommerce`, `college`, `banking`, `employees`, `sales`) plus a blank `sandbox` schema. Each learner executes queries inside a per-user cloned workspace schema under a restricted `sql_learner_role`, statement timeouts, row caps, and PostgreSQL AST checks.

---

## 1. Prerequisites

- **Option A (Docker)**: Docker Desktop with Docker Compose
- **Option B (Windows Local / Non-Docker)**:
  - Python 3.11+
  - Node.js 20+ and npm 10+
  - PostgreSQL 16+ (optional — if no local PostgreSQL is running on port `5432` and `AUTO_START_LOCAL_POSTGRES=true`, the backend automatically runs an embedded real local PostgreSQL server via `pgserver` inside `backend/.pgdata`).

---

## 2. Quick Start with Docker Compose

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Open:
- Website: `http://localhost:5173`
- API Health: `http://localhost:8000/api/health`
- Swagger API Docs: `http://localhost:8000/docs`

---

## 3. Local Setup on Windows PowerShell (Without Docker)

### Step 1: Copy environment file
```powershell
cd d:\SQL
Copy-Item .env.example .env
```

### Step 2: Install Backend Dependencies
```powershell
cd d:\SQL\backend
pip install -r requirements-local.txt
```
*(If using an external PostgreSQL server already running on `localhost:5432`, `pip install -r requirements.txt` is sufficient.)*

### Step 3: Install Frontend Dependencies
```powershell
cd d:\SQL\frontend
npm install
```

### Step 4: Initialize & Seed PostgreSQL
When the backend starts (`uvicorn app.main:app`), it automatically:
1. Connects to PostgreSQL at `POSTGRES_HOST:POSTGRES_PORT` (or launches local PostgreSQL via `pgserver` if port `5432` is unused).
2. Bootstraps `sql_mastery_app` and `sql_mastery_practice` plus least-privilege roles (`sql_app_user`, `sql_practice_admin`, `sql_learner_role`).
3. Runs Alembic migrations (`alembic upgrade head`).
4. Runs `database/schema.sql` and `database/seed.sql` idempotently.

*(Optional manual Alembic run from `d:\SQL\backend`: `alembic upgrade head`)*

### Step 5: Start Backend & Frontend
Terminal 1 (Backend):
```powershell
cd d:\SQL\backend
uvicorn app.main:app --reload --port 8000
```

Terminal 2 (Frontend):
```powershell
cd d:\SQL\frontend
npm run dev
```

Or launch both together with one script:
```powershell
cd d:\SQL
.\start-dev.ps1
```

---

## 4. Local URLs

- **Frontend App**: `http://localhost:5173`
- **Backend API**: `http://localhost:8000`
- **Interactive OpenAPI Docs**: `http://localhost:8000/docs`
- **PostgreSQL**: `localhost:5432` (when Docker or native PostgreSQL is used)

---

## 5. Resetting the Learning Database

- **Inside the Web App**: Click **Reset DB** in the SQL editor toolbar, or visit **Settings → Reset All Practice Datasets**.
- **Via API**: `POST http://localhost:8000/api/sql/reset` with JSON `{"dataset": "trail_base"}`.
- **Manual SQL Reset**: Execute `database/reset.sql` followed by `database/schema.sql` and `database/seed.sql` against `sql_mastery_practice`.

---

## 6. Running Tests

### Backend Tests (Pytest against real PostgreSQL)
```powershell
cd d:\SQL\backend
pytest -v
```

### Frontend Unit Tests (Vitest + React Testing Library)
```powershell
cd d:\SQL\frontend
npm test
```

### End-to-End Tests (Playwright)
With backend (`:8000`) and frontend (`:5173`) running:
```powershell
cd d:\SQL\frontend
npx playwright test
```

---

## 7. Troubleshooting

1. **Port `8000` or `5173` already in use**: Stop any leftover Node/Uvicorn process (`Get-Process python,node`) or change the port flag.
2. **PostgreSQL authentication failure against an existing local PostgreSQL install**: Update `POSTGRES_SUPERUSER`, `POSTGRES_SUPERPASS`, `APP_DATABASE_URL`, and `PRACTICE_*` credentials inside `.env` to match your local PostgreSQL superuser password.
3. **Node `EPERM: operation not permitted, mkdir` on Windows**: Re-run `npm install` or `npm run build` once.
4. **Practice tables modified during `INSERT`/`UPDATE`/`DELETE` lessons**: Click **Reset DB** to restore that dataset instantly.

---

## 8. Hosting on GitHub & GitHub Pages (`FelixMathew/MASTER-YOUR-SQL`)

GitHub Pages serves static frontend assets only and cannot execute FastAPI or host PostgreSQL. To publish the full interactive app at `https://felixmathew.github.io/MASTER-YOUR-SQL/`:

1. **Deploy the Backend + PostgreSQL (e.g. Render)**:
   - Connect `https://github.com/FelixMathew/MASTER-YOUR-SQL` to Render using the included `render.yaml` Blueprint (provisions managed PostgreSQL + FastAPI backend with `CORS_ORIGINS=https://felixmathew.github.io,http://localhost:5173`).
   - Copy your deployed backend URL (e.g. `https://sql-mastery-backend.onrender.com`).
2. **Configure GitHub Pages & API Variable**:
   - In GitHub Repository **Settings → Pages**, set **Source** to **GitHub Actions**.
   - In GitHub Repository **Settings → Secrets and variables → Actions → Variables**, add `VITE_API_URL` = `https://sql-mastery-backend.onrender.com/api`.
   - Re-run or push to `main` so `.github/workflows/deploy-pages.yml` builds and publishes `frontend/dist` to `https://felixmathew.github.io/MASTER-YOUR-SQL/`.
