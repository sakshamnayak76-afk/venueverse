# Phase 5: backend and database

The frontend no longer has data files. Everything comes from PostgreSQL through FastAPI.

## What this adds
- Database tables (SQLAlchemy models, `backend/app/models.py`): categories, venues, sections,
  seats, events, ticket_pricing, event_seats. Created by an Alembic migration
  (`backend/alembic/versions/0001_catalogue_tables.py`).
- Seed data (`backend/seed/`): 16 real venues (with sources), 12 demo events, and the Chennai
  arena layout (7,761 seats). `python -m scripts.seed` loads it; each event gets one status
  row per seat (`event_seats`).
- API (`backend/app/api/v1/catalog.py`), all under /api/v1:
  - GET /categories
  - GET /venues, GET /venues/{id}, GET /venues/{id}/layout
  - GET /events?category=&city=&q=, GET /events/{id}
  - GET /events/{id}/availability
- `backend/start.sh`: on container start, runs migrations, seeds the first time only, starts the API.
- Frontend reads the API (`src/lib/api.ts`, `src/lib/useApi.ts`); search and filters run on the server.
- 11 backend tests against a separate `venueverse_test` database; CI starts its own Postgres.

## Install it
1. Stop Docker: Ctrl+C, then `docker compose down`
2. Remove files that moved (the data now lives in the backend):
       cd ~/projects/venueverse
       rm -r frontend/src/data frontend/public/venues
       rm -f frontend/src/venue3d/status.test.ts
3. Extract the zip and copy it in:
       rm -rf /tmp/phase5 && unzip -o ~/Downloads/venueverse-phase5.zip -d /tmp/phase5
       cp -r /tmp/phase5/venueverse/. ~/projects/venueverse/
4. Start: `docker compose up --build`
   The backend log should show: `Running upgrade -> 0001...` then `Seeded: categories 4, venues 16, ...`
5. Check: http://localhost:8000/docs (try GET /events) and http://localhost:5173

## Run the backend tests (Docker must be running, for the database on port 5433)
    cd backend && source .venv/bin/activate
    pip install -r requirements-dev.txt
    pytest -q            # 11 passed
    deactivate

## Reload the seed data (e.g. after editing backend/seed/*.json)
    docker compose exec backend python -m scripts.seed

## Save to GitHub
    git add -A
    git commit -m "Phase 5: PostgreSQL catalogue, Alembic migration, seed data and read API"
    git push
