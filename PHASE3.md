# Phase 3: the 3D venue

## What this adds
- `venues/generators/bowl.py`: turns a venue's numbers into a seat layout file
  (`frontend/public/venues/<venue-id>.layout.json`). It adds seats row by row and stops
  before passing the venue's VERIFIED capacity. First venue: JN Indoor Stadium, Chennai
  (8,000 capacity, 7,761 seats generated, 34 blocks).
- `frontend/src/venue3d/`: the 3D engine (React Three Fiber)
  - `Bowl.tsx`: stepped concrete tiers + the glowing upper-tier band
  - `Court.tsx`: FIBA court (28 m × 15 m) with lines, keys and hoops
  - `Seats.tsx`: every seat in ONE instanced mesh (7,761 chairs, one draw call)
  - `VenueViewer.tsx`: camera fly-ins, hover tooltips, seat picking (up to 6), seat panel, "View from seat"
  - `status.ts`: stand-in "booked" seats until the backend exists (Phase 6)
- Event page shows the 3D view for venues that have a layout; others say "coming soon"
- Tests: 5 generator tests (Python) + 4 more frontend tests; CI runs both

## Install it
1. Stop Docker: Ctrl+C, then `docker compose down`
2. Extract `venueverse-phase3.zip` (right-click → Extract Here), then:
   `cp -r ~/Downloads/venueverse-phase3/venueverse/. ~/projects/venueverse/`
3. `docker compose up --build -V`   (-V = reinstall packages; three.js is new)
4. Open http://localhost:5173/events/demo-basketball-chennai

## Try it
- Hover the bowl: each block shows its name and price
- Click a block: the camera flies in
- Click blue seats to select (yellow = selected, dark = booked). Max 6.
- In the right panel, click "View from seat"
- "Overview" button flies back out

## Regenerate a layout (after changing numbers in bowl.py)
    python3 venues/generators/bowl.py
    python3 -m unittest discover -s venues/tests -t .

## Save to GitHub
    git add .
    git commit -m "Phase 3: 3D arena with seat picking and seat view"
    git push
