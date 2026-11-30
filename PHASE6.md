# Phase 6: sign-in and seat holds

## What this adds
- Sign-in (development mode): name + email, no password. The API issues a signed token (JWT, 24 h).
  `POST /api/v1/auth/dev-login`, `GET /api/v1/auth/me`. Replaced by Supabase login at deployment;
  the API refuses to start if dev sign-in is left on with ENVIRONMENT=production.
- Seat holds (`backend/app/services/booking_service.py`):
  - `POST /api/v1/holds` holds up to 6 seats for 10 minutes
  - `GET /api/v1/holds/current?event_id=` gets your hold back after a reload
  - `DELETE /api/v1/holds/{id}` releases it
  - Seats are locked with `SELECT ... FOR UPDATE NOWAIT` inside one transaction,
    so two people can never hold the same seat
  - A background job frees expired holds every 30 seconds
- Migration 0002: `users`, `reservations`, `event_seats.reservation_id`
- Frontend: Sign in link in the header, sign-in inside the seat panel,
  "Hold seats for 10 minutes", countdown timer, Release, a "just taken" message if someone
  beats you to a seat, and seat availability refreshed every 10 seconds
- Tests: 20 backend tests, including 20 users racing for one seat (exactly one wins)

## Install it
1. Stop Docker: Ctrl+C, then `docker compose down`
2. Unzip and copy:
       rm -rf /tmp/phase6 && unzip -o ~/Downloads/venueverse-phase6.zip -d /tmp/phase6
       cp -r /tmp/phase6/venueverse/. ~/projects/venueverse/
3. `docker compose up --build`   (--build installs the new PyJWT package)
   The backend log shows: `Running upgrade ... -> ... users reservations seat holds`

## Try it (two browsers = two people)
1. Open http://localhost:5173/events/demo-basketball-chennai in Chrome
2. Open the same page in a private window (Ctrl+Shift+N)
3. In both, fly into the same block and pick the same seats
4. Sign in as different people in each (the form appears in the seat panel)
5. Click "Hold seats" in the first window: a 10:00 timer starts
6. Click "Hold seats" in the second: you get "Just taken by someone else"

## Run the backend tests (Docker running)
    cd backend && source .venv/bin/activate && pip install -r requirements-dev.txt && pytest -q   # 20 passed

## Save to GitHub
    git add -A
    git commit -m "Phase 6: sign-in and race-safe seat holds"
    git push
