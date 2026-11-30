"""Admin dashboard API. Every route requires the admin role (dev: sign in as admin@venueverse.dev)."""
import re
import secrets
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import case, func, insert, literal, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import current_user
from app.db import get_session
from app.models import (
    Booking,
    Category,
    Event,
    EventSeat,
    Reservation,
    Seat,
    Section,
    Ticket,
    TicketPricing,
    User,
    Venue,
)
from app.schemas import Out
from app.services.booking_service import utcnow


async def require_admin(user: Annotated[User, Depends(current_user)]) -> User:
    if user.role != "admin":
        raise HTTPException(403, "Admins only")
    return user


router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])
DB = Annotated[AsyncSession, Depends(get_session)]


class TierIn(Out):
    name: str = Field(min_length=1, max_length=64)
    price_paise: int = Field(gt=0, le=10_000_000)  # up to ₹1,00,000


class PricesIn(Out):
    tiers: list[TierIn] = Field(min_length=1)


class EventIn(Out):
    title: str = Field(min_length=3, max_length=160)
    category: str
    venue_id: str
    starts_at: datetime
    description: str = Field(default="", max_length=2000)
    tiers: list[TierIn] = Field(min_length=1, max_length=12)


@router.get("/summary")
async def summary(db: DB):
    """Totals, per-event sales and the latest bookings."""
    now = utcnow()
    seat_counts = dict((await db.execute(
        select(EventSeat.event_id, func.count()).group_by(EventSeat.event_id)
    )).all())
    status_counts = (await db.execute(
        select(
            EventSeat.event_id,
            func.sum(case((EventSeat.status == "booked", 1), else_=0)),
            func.sum(case(((EventSeat.status == "held") & (Reservation.expires_at > now), 1), else_=0)),
        )
        .outerjoin(Reservation, Reservation.id == EventSeat.reservation_id)
        .group_by(EventSeat.event_id)
    )).all()
    booked = {e: (b or 0, h or 0) for e, b, h in status_counts}
    sales = {e: (n, rev) for e, n, rev in (await db.execute(
        select(Booking.event_id, func.count(Ticket.id), func.coalesce(func.sum(Ticket.price_paise), 0))
        .join(Ticket, Ticket.booking_id == Booking.id).group_by(Booking.event_id)
    )).all()}
    revenue = {e: r for e, r in (await db.execute(
        select(Booking.event_id, func.sum(Booking.total_paise)).group_by(Booking.event_id)
    )).all()}

    events = (await db.scalars(select(Event).options(selectinload(Event.venue), selectinload(Event.tiers))
                               .order_by(Event.starts_at))).all()
    recent = (await db.execute(
        select(Booking, User, Event).join(User, User.id == Booking.user_id).join(Event, Event.id == Booking.event_id)
        .order_by(Booking.created_at.desc()).limit(10)
    )).all()
    tickets_by_booking = dict((await db.execute(
        select(Ticket.booking_id, func.count()).where(Ticket.booking_id.in_([b.id for b, _, _ in recent]))
        .group_by(Ticket.booking_id)
    )).all()) if recent else {}

    return {
        "totals": {
            "bookings": await db.scalar(select(func.count()).select_from(Booking)) or 0,
            "tickets": await db.scalar(select(func.count()).select_from(Ticket)) or 0,
            "revenuePaise": await db.scalar(select(func.coalesce(func.sum(Booking.total_paise), 0))) or 0,
            "users": await db.scalar(select(func.count()).select_from(User)) or 0,
        },
        "events": [
            {
                "id": e.id, "title": e.title, "category": e.category_id, "venueName": e.venue.name,
                "city": e.venue.city, "startsAt": e.starts_at, "sourceType": e.source_type,
                "seatTotal": seat_counts.get(e.id), "booked": booked.get(e.id, (0, 0))[0],
                "held": booked.get(e.id, (0, 0))[1], "ticketsSold": sales.get(e.id, (0, 0))[0],
                "revenuePaise": revenue.get(e.id, 0),
                "tiers": [{"name": t.tier, "pricePaise": t.price_paise} for t in e.tiers],
            }
            for e in events
        ],
        "recentBookings": [
            {"code": b.code, "eventTitle": ev.title, "userName": u.name, "userEmail": u.email,
             "seatCount": tickets_by_booking.get(b.id, 0), "totalPaise": b.total_paise, "createdAt": b.created_at}
            for b, u, ev in recent
        ],
    }


@router.put("/events/{event_id}/prices")
async def update_prices(event_id: str, body: PricesIn, db: DB):
    """Change prices of existing tiers. Bookings already made keep the price they paid."""
    rows = {t.tier: t for t in (await db.scalars(select(TicketPricing).where(TicketPricing.event_id == event_id))).all()}
    if not rows:
        raise HTTPException(404, "Event not found")
    unknown = [t.name for t in body.tiers if t.name not in rows]
    if unknown:
        raise HTTPException(422, f"Unknown tier(s): {', '.join(unknown)}")
    for t in body.tiers:
        rows[t.name].price_paise = t.price_paise
    await db.commit()
    return {"tiers": [{"name": r.tier, "pricePaise": r.price_paise} for r in sorted(rows.values(), key=lambda r: r.sort_order)]}


@router.get("/venues/{venue_id}/tiers")
async def venue_tiers(venue_id: str, db: DB):
    """Tier names a new event at this venue must price (from its 3D layout), or [] if it has none."""
    names = (await db.scalars(select(Section.tier).where(Section.venue_id == venue_id)
                              .group_by(Section.tier).order_by(func.min(Section.sort_index)))).all()
    return {"venueId": venue_id, "tiers": list(names)}


def _slug(title: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:48]
    return f"{base}-{secrets.token_hex(2)}"


@router.post("/events", status_code=201)
async def create_event(body: EventIn, db: DB):
    venue = await db.get(Venue, body.venue_id)
    if venue is None or await db.get(Category, body.category) is None:
        raise HTTPException(422, "Unknown venue or category")
    if body.starts_at.tzinfo is None:
        raise HTTPException(422, "startsAt needs a time zone, e.g. 2027-03-01T19:30:00+05:30")
    names = [t.name for t in body.tiers]
    if len(set(names)) != len(names):
        raise HTTPException(422, "Tier names must be different")
    layout_tiers = set((await db.scalars(select(Section.tier).where(Section.venue_id == venue.id))).all())
    missing = sorted(layout_tiers - set(names))
    if missing:
        raise HTTPException(422, f"This venue's seat map needs prices for: {', '.join(missing)}")

    event = Event(
        id=_slug(body.title), title=body.title, category_id=body.category, venue_id=venue.id,
        starts_at=body.starts_at, description=body.description, source_type="demo",
        tiers=[TicketPricing(tier=t.name, price_paise=t.price_paise, sort_order=i) for i, t in enumerate(body.tiers)],
    )
    db.add(event)
    await db.flush()
    if layout_tiers:  # one status row per seat, all available (done inside the database, fast even for 131k seats)
        await db.execute(insert(EventSeat).from_select(
            ["event_id", "seat_id", "status", "version"],
            select(literal(event.id), Seat.id, literal("available"), literal(0)).where(Seat.venue_id == venue.id),
        ))
    await db.commit()
    return {"id": event.id}
