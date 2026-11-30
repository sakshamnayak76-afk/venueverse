# Phase 2: frontend foundation

## What this adds
- Tailwind CSS styling with a dark arena theme, page routing (React Router), lucide icons
- Pages: Home, Events (filter by category, city, search), Event detail, Venues, Status, 404
- `src/data/venues.ts`: 16 real Indian venues, every figure with its source link and checked date
- `src/data/events.ts`: 12 DEMO events with SAMPLE prices, labelled "Demo" everywhere in the UI
- `src/lib/format.ts`: rupees with Indian grouping (₹1,23,456), dates and times in IST
- 7 frontend tests (Vitest), now also run by GitHub Actions

## Install it
1. Stop Docker (Ctrl+C, then `docker compose down`).
2. Unzip `venueverse-phase2.zip` somewhere, then copy its contents over your project:
   `cp -r ~/Downloads/venueverse-phase2/venueverse/. ~/projects/venueverse/`
   (Your docker-compose.yml and .env.example are not in the zip, so your port fixes stay.)
3. Start with fresh packages: `docker compose up --build -V`
   (`-V` makes Docker reinstall node_modules so the new packages are picked up.)
4. Open http://localhost:5173 and click through Home → Events → an event → Venues.

## Run the tests locally (optional)
    cd frontend && npm install && npm test

## Save to GitHub
    git add .
    git commit -m "Phase 2: home, events, venues pages with real venue data"
    git push
