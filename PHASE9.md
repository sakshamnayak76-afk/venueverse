# Phase 9: a real stadium in 3D, and the admin dashboard

## Part 1: Narendra Modi Stadium, Ahmedabad (the cricket stadium)
- Generator (`venues/generators/bowl.py`) now supports cricket ovals, a premium pavilion arc,
  and capped corporate boxes. Ahmedabad uses the published figures:
  132,000 capacity, 160 m × 140 m oval, 76 corporate boxes × 25 people.
  Result: 131,274 seats in 132 blocks (Lower tier 42,402 · Pavilion 4,036 · Corporate box 1,896 ·
  Upper tier 82,940). Chennai's layout is unchanged.
- 3D: cricket ground (outfield oval, mowing stripes, boundary rope, 22-yard pitch, creases, stumps,
  30-yard circle from the Laws of Cricket). Camera, fog and lighting scale to the venue's size.
- Speed for 131k seats: one draw call; simpler chairs above 30k seats; picking tests each block's
  bounding sphere first (≈130 checks instead of 131,000); layout JSON cached and gzipped
  (5 MB -> 1.3 MB); seed uses TRUNCATE; new index on event_seats.seat_id.
- The demo T20 event in Ahmedabad and the AI assistant both work with the stadium.

## Part 2: Admin dashboard (/admin)
- Sign in as **admin@venueverse.dev** (development) and an "Admin" link appears.
- Revenue, tickets, bookings, users; per event: seats sold here vs demo pre-booked, revenue, prices.
- Edit prices inline. Add an event: for a 3D venue the form lists the tiers its seat map needs,
  and creating the event gives it one status row per seat (131,274 for Ahmedabad, done in SQL).
- API: GET /admin/summary, PUT /admin/events/{id}/prices, GET /admin/venues/{id}/tiers,
  POST /admin/events. Admin role required (401/403 otherwise).
- Tests: 47 backend + 7 generator tests.

## Install it
1. `docker compose down`
2. Unzip and copy:
       rm -rf /tmp/phase9 && unzip -o ~/Downloads/venueverse-phase9.zip -d /tmp/phase9
       cp -r /tmp/phase9/venueverse/. ~/projects/venueverse/
3. Reload the seed data, because the stadium's seats are new:
       docker compose up --build -d
       docker compose exec backend python -m scripts.seed
       docker compose restart backend
       docker compose logs -f backend      (Ctrl+C to stop watching)
4. Try: http://localhost:5173/events/demo-t20-ahmedabad  and  http://localhost:5173/admin

The stadium is heavy: the first load takes a few seconds. If it's slow on your laptop, tell me.

## Save to GitHub
    git add -A
    git commit -m "Phase 9: Narendra Modi Stadium in 3D (131k seats) and admin dashboard"
    git push
