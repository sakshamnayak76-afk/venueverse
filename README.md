# VenueVerse — 3D ticket booking for Indian stadiums

Portfolio project: interactive 3D venues, concurrency-safe seat booking, Razorpay (test mode) payments, QR tickets and an AI seat-recommendation agent.

This repo is at **Phase 1: environment setup**. When you finish this guide, one command starts the database, backend and frontend, and a status page shows three green dots.

---

## Phase 1 guide (Ubuntu / Debian / Linux Mint)

Time needed: about 1 hour, mostly downloads.

### Step 1 — Install the tools (one script)

```bash
cd ~/projects            # or wherever you keep code
unzip venueverse-phase1.zip
cd venueverse
bash scripts/setup-ubuntu.sh
```

The script installs: Git, Python 3 + venv, Node.js 24 LTS (via nvm), Docker Engine + Compose, VS Code and Blender.
It asks for your sudo password once.

**Then log out and log back in** (or reboot). This is needed so you can run `docker` without `sudo`.

### Step 2 — Check everything installed

```bash
bash scripts/check-env.sh
```

Every line should show a version number, and the last line should say `docker daemon running`.
If something says `MISSING`, send me the output.

### Step 3 — Tell Git who you are (first time only)

```bash
git config --global user.name  "Your Name"
git config --global user.email "you@example.com"
git config --global init.defaultBranch main
```

### Step 4 — Start the whole project

```bash
docker compose up --build
```

The first run downloads images (about 5 minutes). Leave this terminal running.
Open **http://localhost:5173** in your browser. You should see three green dots:

| Dot | Means |
| --- | --- |
| Frontend (React + Vite) | the web app is running |
| Backend (FastAPI) | the API answered `/api/v1/health` |
| Database (PostgreSQL) | the API connected to Postgres |

Also open **http://localhost:8000/docs**. This is FastAPI's automatic API documentation; you will use it a lot.

To stop everything: press `Ctrl+C`, then `docker compose down`.

### Step 5 — Open it in VS Code

```bash
code .
```

VS Code will offer to install the recommended extensions (Python, Ruff, ESLint, Prettier, Tailwind, Docker, GitLens). Click **Install All**.

### Step 6 — Run the backend tests

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
pytest -q          # expect: 1 passed
ruff check .       # expect: All checks passed!
deactivate
cd ..
```

### Step 7 — Put it on GitHub

1. On github.com, create a new **public** repository called `venueverse`. Do not add a README (you already have one).
2. Then:

```bash
git init
git add .
git commit -m "Phase 1: project skeleton with FastAPI, React and Postgres"
git remote add origin https://github.com/<your-username>/venueverse.git
git push -u origin main
```

GitHub will ask for a password: use a **personal access token** (GitHub → Settings → Developer settings → Personal access tokens), not your account password. Or set up SSH keys.

After the push, open the **Actions** tab on GitHub: the CI workflow runs the backend tests and frontend build automatically. A green tick means Phase 1 is complete.

### Step 8 — Open Blender once

Run `blender` from the terminal. Just check it opens; we start using it in Phase 3.

---

## What is in this repo

```
venueverse/
├── docker-compose.yml        # Postgres (+pgvector), Redis, backend, frontend
├── .env.example              # settings template; real secrets go in .env (never committed)
├── .github/workflows/ci.yml  # tests + build on every push
├── scripts/
│   ├── setup-ubuntu.sh       # installs all Phase 1 tools
│   └── check-env.sh          # prints installed versions
├── backend/                  # FastAPI (Python)
│   ├── app/main.py           # creates the app, CORS, routes
│   ├── app/core/config.py    # settings from environment variables
│   ├── app/db.py             # database connection
│   ├── app/api/v1/health.py  # GET /api/v1/health
│   └── tests/test_health.py
└── frontend/                 # React + TypeScript + Vite
    ├── vite.config.ts        # forwards /api calls to the backend
    └── src/App.tsx           # Phase 1 status page
```

## Common problems

| Problem | Fix |
| --- | --- |
| `permission denied ... docker.sock` | You have not logged out and in since setup. Or run `newgrp docker` in the terminal. |
| `port 5432 is already allocated` | A local PostgreSQL is running: `sudo systemctl stop postgresql`. |
| Database dot is red, others green | Wait 10 seconds and refresh; Postgres starts slower than the API. |
| `nvm: command not found` | Close and reopen the terminal. |
| Frontend shows a blank page | Check the `frontend` logs in the compose terminal for an error. |

## Next: Phase 2

Home page, event categories, event listing with real Indian venues (mock data first), routing and the dark UI theme.
