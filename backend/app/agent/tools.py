"""The agent's tools. They only READ the database, and every number the agent shows comes from here."""
import itertools
import math
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Event, EventSeat, Reservation, Seat, Section, Venue
from app.services.booking_service import utcnow


@dataclass
class EventHit:
    id: str
    title: str
    category: str
    venue_name: str
    city: str
    starts_at: str
    has_layout: bool


@dataclass
class Option:
    """One thing the agent could recommend: a section (3D venues) or a price tier (others)."""

    event: EventHit
    tier: str
    price_paise: int
    section_id: str | None = None      # e.g. "L1-E" (3D venues only)
    section_name: str | None = None
    seats_left: int | None = None
    best_block: int | None = None      # most free seats side by side in one row
    best_row: str | None = None
    view_score: int | None = None      # 0-100, estimated from seat position (3D venues only)
    notes: list[str] = field(default_factory=list)


async def search_events(db: AsyncSession, category: str | None, city: str | None, query: str | None,
                        event_id: str | None = None, limit: int = 3) -> list[EventHit]:
    stmt = select(Event).join(Event.venue).options(selectinload(Event.venue)).order_by(Event.starts_at)
    if event_id:
        stmt = stmt.where(Event.id == event_id)
    else:
        if category:
            stmt = stmt.where(Event.category_id == category)
        if city:
            stmt = stmt.where(Venue.city.ilike(f"%{city}%"))  # "Delhi" also finds "New Delhi"
        if query:
            stmt = stmt.where(Event.title.ilike(f"%{query}%") | Venue.name.ilike(f"%{query}%"))
    rows = (await db.scalars(stmt.where(Event.starts_at > utcnow()).limit(limit))).all()
    return [EventHit(e.id, e.title, e.category_id, e.venue.name, e.venue.city, e.starts_at.isoformat(),
                     e.venue.layout is not None) for e in rows]


async def options_for(db: AsyncSession, hit: EventHit) -> list[Option]:
    event = await db.scalar(select(Event).where(Event.id == hit.id)
                            .options(selectinload(Event.tiers), selectinload(Event.venue)))
    price = {t.tier: t.price_paise for t in event.tiers}
    if not hit.has_layout:
        return [Option(hit, t.tier, t.price_paise, notes=["seat-level availability not mapped for this venue yet"])
                for t in event.tiers]

    sections = (await db.scalars(select(Section).join(Event, Event.venue_id == Section.venue_id)
                                 .where(Event.id == hit.id).order_by(Section.sort_index))).all()
    live_hold = (EventSeat.status == "held") & (Reservation.expires_at > utcnow())
    free = (await db.execute(
        select(Seat.section_id, Seat.row_label, Seat.number)
        .join(EventSeat, EventSeat.seat_id == Seat.id)
        .outerjoin(Reservation, Reservation.id == EventSeat.reservation_id)
        .where(EventSeat.event_id == hit.id, ~(EventSeat.status.in_(["booked", "blocked"]) | live_hold))
        .order_by(Seat.section_id, Seat.row_label, Seat.number)
    )).all()

    by_section: dict[int, dict[str, list[int]]] = {}
    for sec_id, row, num in free:
        by_section.setdefault(sec_id, {}).setdefault(row, []).append(num)

    # View estimate (labelled as an estimate): closer to the focus scores higher. The focus is the
    # field centre, or the stage at a concert. For sports, side-on blocks score a little higher.
    field = (event.venue.layout or {}).get("field", {})
    fx, fz = (field.get("focus") or [0, 0])
    concert = field.get("kind") == "concert"
    dists = [math.hypot(s.center[0] - fx, s.center[2] - fz) for s in sections if s.center]
    dmin, dmax = min(dists), max(dists)
    options = []
    for s in sections:
        rows = by_section.get(s.id, {})
        best_block, best_row = 0, None
        for row, nums in rows.items():
            run = longest = 1
            for a, b in itertools.pairwise(nums):
                run = run + 1 if b == a + 1 else 1
                longest = max(longest, run)
            if nums and longest > best_block:
                best_block, best_row = longest, row
        cx, _, cz = s.center
        d = math.hypot(cx - fx, cz - fz)
        closeness = 1 - (d - dmin) / (dmax - dmin or 1)
        seats_left = sum(len(v) for v in rows.values())
        if s.standing:  # standing zones sell entry, so "seats together" doesn't apply
            best_block, best_row = seats_left, None
        if concert:
            view, note = round(100 * closeness), "view score estimated from distance to the stage"
        else:
            view = round(70 * closeness + 30 * abs(cz) / (math.hypot(cx, cz) or 1))
            note = "view score estimated from seat position (distance to the field, side-on angle)"
        options.append(Option(hit, s.tier, price.get(s.tier, 0), s.code, s.name, seats_left,
                              best_block, best_row, view, notes=[note]))
    return options
