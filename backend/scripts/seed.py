"""Load the seed data (backend/seed/*.json) into the database.

    python -m scripts.seed             # wipe catalogue tables and reload everything
    python -m scripts.seed --if-empty  # only load if the database has no categories yet

Venues and their facts come from seed/venues.json (real, sourced). Events in
seed/events.json are DEMO events with sample prices. Seat layouts come from
seed/layouts/<venue>.layout.json, made by venues/generators/bowl.py.
"""
import argparse
import asyncio
import gzip
import json
from datetime import date, datetime
from pathlib import Path

from sqlalchemy import func, insert, select, text

from app.db import SessionLocal, engine
from app.models import (
    Booking,
    Category,
    Event,
    EventSeat,
    Payment,
    Reservation,
    Seat,
    Section,
    Ticket,
    TicketPricing,
    Venue,
)

SEED = Path(__file__).resolve().parents[1] / "seed"

# Demo only: share of seats shown as already booked, until real bookings exist (Phase 6).
DEMO_BOOKED_SHARE = {
    "Courtside": 0.45, "Mat-side": 0.45, "Pavilion": 0.35, "Corporate box": 0.4, "VIP box": 0.5, "VIP": 0.35,
    "Premium": 0.3, "Fan pit": 0.4, "Lower": 0.25, "Upper": 0.15,
}


def hash01(text: str) -> float:
    """Deterministic hash of a string to [0, 1): FNV-1a, then a final mix so that
    neighbouring seats ("...-A-11", "...-A-12") land far apart instead of in long runs."""
    h = 2166136261
    for ch in text:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    h ^= h >> 16
    h = (h * 0x85EBCA6B) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 0xC2B2AE35) & 0xFFFFFFFF
    h ^= h >> 16
    return h / 4294967296


def load(name: str):
    return json.loads((SEED / name).read_text(encoding="utf-8"))


async def seed(if_empty: bool) -> None:
    async with SessionLocal() as s:
        if if_empty and (await s.scalar(select(func.count()).select_from(Category))):
            print("Database already has data; skipping seed.")
            return

        # Empty the catalogue (and everything that depends on it) in one step. TRUNCATE is far
        # faster than DELETE for 100k+ seats, because it skips per-row foreign-key checks.
        tables = ", ".join(m.__tablename__ for m in (Ticket, Booking, Payment, EventSeat, Reservation,
                                                     TicketPricing, Event, Seat, Section, Venue, Category))
        await s.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))

        cats = load("categories.json")
        s.add_all(Category(id=c["slug"], name=c["name"], tagline=c["tagline"], sort_order=i) for i, c in enumerate(cats))

        layouts = {
            p.name.removesuffix(".layout.json.gz"): json.loads(gzip.decompress(p.read_bytes()))
            for p in sorted((SEED / "layouts").glob("*.layout.json.gz"))
        }

        for v in load("venues.json"):
            lay = layouts.get(v["id"])
            s.add(Venue(
                id=v["id"], name=v["name"], city=v["city"], state=v["state"], kind=v["kind"],
                capacity=v["capacity"], capacity_note=v.get("capacityNote"), playing_area=v.get("playingArea"),
                ends=v.get("ends"), hospitality=v.get("hospitality"), operator=v["operator"],
                source_url=v["sourceUrl"], checked_at=date.fromisoformat(v["checkedAt"]),
                layout=None if not lay else {
                    "sourceType": lay["sourceType"], "capacitySource": lay["capacitySource"], "field": lay["field"],
                    "shapePower": lay["shapePower"], "rings": lay["rings"], "notes": lay["notes"],
                    "maxTotal": lay.get("maxTotal"), "maxTotalSource": lay.get("maxTotalSource"),
                },
            ))
        await s.flush()

        # Sections and seats for venues that have a 3D layout.
        seat_ids: dict[str, list[tuple[int, str, str]]] = {}  # venue -> [(seat_id, seat_key, tier)]
        for venue_id, lay in layouts.items():
            section_rows = []
            for i, sec in enumerate(lay["sections"]):
                row = Section(
                    venue_id=venue_id, code=sec["id"], name=sec["name"], level=sec["level"], tier=sec["tier"],
                    premium=sec.get("premium", False), standing=sec.get("standing", False),
                    seat_count=sec["seatCount"], center=sec.get("center"), camera=sec.get("camera"), sort_index=i,
                )
                s.add(row)
                section_rows.append(row)
            await s.flush()
            values = [
                {"venue_id": venue_id, "section_id": section_rows[sec].id, "seq": seq, "row_label": row,
                 "number": num, "x": x, "y": y, "z": z, "yaw": yaw}
                for seq, (sec, row, num, x, y, z, yaw) in enumerate(lay["seats"])
            ]
            ids = (await s.execute(insert(Seat).returning(Seat.id), values)).scalars().all()
            seat_ids[venue_id] = [
                (sid, f"{section_rows[sec].code}-{row}-{num}", section_rows[sec].tier)
                for sid, (sec, row, num, *_xyz) in zip(ids, lay["seats"], strict=True)
            ]

        for e in load("events.json"):
            s.add(Event(
                id=e["id"], title=e["title"], category_id=e["category"], venue_id=e["venueId"],
                starts_at=datetime.fromisoformat(e["startsAt"]), description=e["description"],
                source_type=e["sourceType"],
                tiers=[TicketPricing(tier=t["name"], price_paise=t["pricePaise"], sort_order=i) for i, t in enumerate(e["tiers"])],
            ))
            # Each event gets its own status row for every seat in its venue.
            seats = seat_ids.get(e["venueId"], [])
            if seats:
                await s.execute(insert(EventSeat), [
                    {"event_id": e["id"], "seat_id": sid,
                     "status": "booked" if hash01(f"{e['id']}:{key}") < DEMO_BOOKED_SHARE.get(tier, 0.2) else "available"}
                    for sid, key, tier in seats
                ])

        await s.commit()
        counts = {m.__tablename__: await s.scalar(select(func.count()).select_from(m)) for m in (Category, Venue, Event, Section, Seat, EventSeat)}
        print("Seeded:", ", ".join(f"{k} {v:,}" for k, v in counts.items()))
    await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--if-empty", action="store_true", help="skip if data already exists")
    asyncio.run(seed(parser.parse_args().if_empty))
