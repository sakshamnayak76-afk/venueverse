"""Read-only catalogue API: categories, venues, events, 3D layouts and seat availability."""
import json
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db import get_session
from app.models import Category, Event, EventSeat, Reservation, Seat, Venue
from app.schemas import AvailabilityOut, CategoryOut, EventOut, EventSummaryOut, TierOut, VenueOut
from app.services.booking_service import utcnow

router = APIRouter(tags=["catalogue"])

# One database session per request (FastAPI dependency injection).
DB = Annotated[AsyncSession, Depends(get_session)]


def venue_out(v: Venue) -> VenueOut:
    return VenueOut(
        id=v.id, name=v.name, city=v.city, state=v.state, kind=v.kind, capacity=v.capacity,
        capacity_note=v.capacity_note, playing_area=v.playing_area, ends=v.ends, hospitality=v.hospitality,
        operator=v.operator, source_url=v.source_url, source_type=v.source_type, checked_at=v.checked_at,
        has_layout=v.layout is not None,
    )


def summary_out(e: Event) -> EventSummaryOut:
    return EventSummaryOut(
        id=e.id, title=e.title, category=e.category_id, venue_id=e.venue_id, venue_name=e.venue.name,
        city=e.venue.city, starts_at=e.starts_at, source_type=e.source_type,
        from_price_paise=min((t.price_paise for t in e.tiers), default=0),
    )


@router.get("/categories", response_model=list[CategoryOut])
async def list_categories(db: DB):
    rows = await db.scalars(select(Category).order_by(Category.sort_order))
    return [CategoryOut(slug=c.id, name=c.name, tagline=c.tagline) for c in rows]


@router.get("/venues", response_model=list[VenueOut])
async def list_venues(db: DB):
    rows = await db.scalars(select(Venue).order_by(Venue.capacity.desc()))
    return [venue_out(v) for v in rows]


@router.get("/venues/{venue_id}", response_model=VenueOut)
async def get_venue(venue_id: str, db: DB):
    v = await db.get(Venue, venue_id)
    if not v:
        raise HTTPException(404, "Venue not found")
    return venue_out(v)


# Layouts only change when the seed is reloaded (which restarts the server), so build each once
# and keep the finished JSON bytes: turning 131,000 seat rows into JSON is the slow part.
_layout_cache: dict[str, bytes] = {}
LAYOUT_HEADERS = {"Cache-Control": "public, max-age=300"}


@router.get("/venues/{venue_id}/layout")
async def get_layout(venue_id: str, db: DB):
    """The 3D seat layout, in the same compact shape the generator writes."""
    if venue_id in _layout_cache:
        return Response(_layout_cache[venue_id], media_type="application/json", headers=LAYOUT_HEADERS)
    v = await db.scalar(select(Venue).where(Venue.id == venue_id).options(selectinload(Venue.sections)))
    if not v or not v.layout:
        raise HTTPException(404, "This venue has no 3D layout yet")
    index = {s.id: i for i, s in enumerate(v.sections)}
    seats = await db.execute(
        select(Seat.section_id, Seat.row_label, Seat.number, Seat.x, Seat.y, Seat.z, Seat.yaw)
        .where(Seat.venue_id == venue_id).order_by(Seat.seq)
    )
    seat_list = [[index[r[0]], *r[1:]] for r in seats]
    layout = {
        "venueId": v.id,
        "name": v.name,
        "capacity": v.capacity,
        "seatTotal": len(seat_list),
        **v.layout,
        "sections": [
            {"id": s.code, "name": s.name, "level": s.level, "tier": s.tier, "premium": s.premium, "standing": s.standing, "seatCount": s.seat_count,
             "center": s.center, "camera": s.camera}
            for s in v.sections
        ],
        "seats": seat_list,
    }
    _layout_cache[venue_id] = json.dumps(layout, separators=(",", ":")).encode()
    return Response(_layout_cache[venue_id], media_type="application/json", headers=LAYOUT_HEADERS)


@router.get("/events", response_model=list[EventSummaryOut])
async def list_events(
    db: DB,
    category: str | None = None,
    city: str | None = None,
    q: Annotated[str | None, Query(description="Search in event title and venue name")] = None,
):
    stmt = select(Event).join(Event.venue).options(selectinload(Event.tiers), selectinload(Event.venue)).order_by(Event.starts_at)
    if category:
        stmt = stmt.where(Event.category_id == category)
    if city:
        stmt = stmt.where(Venue.city == city)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(Event.title.ilike(like) | Venue.name.ilike(like))
    return [summary_out(e) for e in await db.scalars(stmt)]


@router.get("/events/{event_id}", response_model=EventOut)
async def get_event(event_id: str, db: DB):
    e = await db.scalar(
        select(Event).where(Event.id == event_id).options(selectinload(Event.tiers), selectinload(Event.venue))
    )
    if not e:
        raise HTTPException(404, "Event not found")
    return EventOut(
        **summary_out(e).model_dump(),
        description=e.description,
        source_url=e.source_url,
        tiers=[TierOut(name=t.tier, price_paise=t.price_paise) for t in e.tiers],
        venue=venue_out(e.venue),
    )


@router.get("/events/{event_id}/availability", response_model=AvailabilityOut)
async def get_availability(event_id: str, db: DB):
    """Which seats can't be picked right now. Not cached: this changes as people book."""
    if not await db.get(Event, event_id):
        raise HTTPException(404, "Event not found")
    total = await db.scalar(select(func.count()).where(EventSeat.event_id == event_id)) or 0
    # Unavailable = booked/blocked, or held by a hold that has not expired yet.
    live_hold = (EventSeat.status == "held") & (Reservation.expires_at > utcnow())
    taken = (await db.scalars(
        select(Seat.seq)
        .join(EventSeat, EventSeat.seat_id == Seat.id)
        .outerjoin(Reservation, Reservation.id == EventSeat.reservation_id)
        .where(EventSeat.event_id == event_id, EventSeat.status.in_(["booked", "blocked"]) | live_hold)
        .order_by(Seat.seq)
    )).all()
    return AvailabilityOut(event_id=event_id, total=total, available=total - len(taken), booked=list(taken))
