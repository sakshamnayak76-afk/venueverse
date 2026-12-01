# Phase 9b — Football, indoor and concert venues in 3D

Every venue type now has the same 3D view as the cricket ground: overview, fly into a block,
pick seats, and see the view from your seat.

| Venue | Event type | Seats in layout | Field drawn |
| --- | --- | --- | --- |
| Salt Lake Stadium (VYBK), Kolkata | Football | 67,720 of 68,000 | FIFA-size pitch, VIP box (240) |
| Fatorda Stadium, Goa | Football | 18,664 of 19,000 | Pitch |
| JLN Stadium, Kochi | Football | 49,970 of 50,000 | Pitch (labelled FIFA standard size) |
| Indira Gandhi Arena, Delhi | Kabaddi / indoor | 14,282 of 14,348 | Kabaddi court 13 × 10 m with baulk and bonus lines |
| JLN Stadium, Delhi | Concert | 60,240 seated + 7,000 standing | Stage, screens, running track, standing zones |

Seat counts come from the published capacities and never go over them. Block shapes and
row counts are approximations, and the badge on every view says "Approximate layout".

## What's new

- **Standing zones (concerts).** The Fan pit (840) and Field standing (6,160) are sold as
  entries, not seats. Clicking a zone adds the next free spot. Tickets read "Standing entry #N".
  The view from a standing spot is at eye height (1.65 m) facing the stage.
- **`frontend/src/venue3d/Pitches.tsx`** (new): football pitch, kabaddi court, concert stage.
- **AI assistant:** "Delhi" now also matches "New Delhi". For concerts it can recommend the
  Fan pit when you ask for a close view.
- **Migration 0006** adds the `standing` flag to sections.
- Layouts are now stored gzipped (`*.layout.json.gz`).

## Update your copy

From `~/projects/venueverse`, unzip over your project, then:

```bash
rm -f backend/seed/layouts/*.layout.json      # old uncompressed files; the .gz ones replace them
docker compose up --build -d
docker compose exec backend python -m scripts.seed
docker compose restart backend
```

The seed **wipes and reloads all demo data**, including test bookings. Allow 1–2 minutes;
it loads about 357,000 seats.

## Check it

1. Open http://localhost:5173/events and open the Kolkata, Goa, Kochi, kabaddi and concert events.
2. Football: click a stand, click 2–3 seats in the front of the view, then click **View from seat**.
3. Concert: the badge should read "60,240 of 60,254 seats + 7,000 standing". Click the
   Fan pit (the small zone in front of the stage), click it again to add entries, and check the side panel.
4. Ask the AI: "2 tickets close to the stage for the concert in Delhi".

Tests: venues 9 · backend 49 · frontend 6. All pass.

```bash
git add -A && git commit -m "Phase 9b: football, kabaddi and concert venues in 3D" && git push
```
