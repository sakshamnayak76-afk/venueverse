"""Your bookings, tickets with QR codes, and gate check-in."""
from datetime import datetime
from typing import Annotated

import jwt
import segno
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.security import ALGORITHM, CurrentUser
from app.db import get_session
from app.models import Booking, Event, Ticket
from app.schemas import Out
from app.services.booking_service import utcnow

router = APIRouter(tags=["bookings"])
DB = Annotated[AsyncSession, Depends(get_session)]


def ticket_token(ticket: Ticket, booking: Booking) -> str:
    """What the QR code holds: a signed, tamper-proof ticket reference."""
    return jwt.encode({"typ": "ticket", "tid": ticket.id, "bk": booking.code}, settings.jwt_secret, algorithm=ALGORITHM)


def qr_svg(data: str) -> str:
    return segno.make(data, error="m").svg_inline(scale=4, border=2, dark="#0b0f1a", light="#ffffff")


class TicketOut(Out):
    id: str
    section: str
    row: str
    number: int
    tier: str
    price_paise: int
    holder_name: str
    checked_in: bool
    qr_svg: str


class BookingSummaryOut(Out):
    code: str
    event_id: str
    event_title: str
    venue_name: str
    city: str
    starts_at: datetime
    seat_count: int
    total_paise: int
    created_at: datetime


class BookingOut(BookingSummaryOut):
    breakdown: dict
    tickets: list[TicketOut]


async def _load(db: AsyncSession, **where) -> list[Booking]:
    stmt = select(Booking).options(selectinload(Booking.tickets), selectinload(Booking.event).selectinload(Event.venue))
    for key, value in where.items():
        stmt = stmt.where(getattr(Booking, key) == value)
    return list((await db.scalars(stmt.order_by(Booking.created_at.desc()))).all())


def _summary(b: Booking) -> dict:
    return {
        "code": b.code, "event_id": b.event_id, "event_title": b.event.title, "venue_name": b.event.venue.name,
        "city": b.event.venue.city, "starts_at": b.event.starts_at, "seat_count": len(b.tickets),
        "total_paise": b.total_paise, "created_at": b.created_at,
    }


@router.get("/me/bookings", response_model=list[BookingSummaryOut])
async def my_bookings(user: CurrentUser, db: DB):
    return [BookingSummaryOut(**_summary(b)) for b in await _load(db, user_id=user.id)]


@router.get("/bookings/{code}", response_model=BookingOut)
async def get_booking(code: str, user: CurrentUser, db: DB):
    found = await _load(db, code=code.upper())
    if not found or found[0].user_id != user.id:
        raise HTTPException(404, "Booking not found")
    b = found[0]
    return BookingOut(
        **_summary(b), breakdown=b.breakdown,
        tickets=[
            TicketOut(id=t.id, section=t.section_name, row=t.row_label, number=t.number, tier=t.tier,
                      price_paise=t.price_paise, holder_name=t.holder_name, checked_in=t.checked_in_at is not None,
                      qr_svg=qr_svg(ticket_token(t, b)))
            for t in b.tickets
        ],
    )


class VerifyTicketIn(Out):
    token: str


class VerifyTicketOut(Out):
    result: str  # valid | already_used | invalid
    message: str
    ticket: dict | None = None


@router.post("/tickets/verify", response_model=VerifyTicketOut)
async def verify_ticket(body: VerifyTicketIn, user: CurrentUser, db: DB):
    """Gate scanner: check a QR token and mark the ticket as used. Admins only."""
    if user.role != "admin":
        raise HTTPException(403, "Gate staff only")
    try:
        claims = jwt.decode(body.token, settings.jwt_secret, algorithms=[ALGORITHM])
        assert claims.get("typ") == "ticket"
    except (jwt.PyJWTError, AssertionError):
        return VerifyTicketOut(result="invalid", message="Not a valid VenueVerse ticket.")
    t = await db.get(Ticket, claims["tid"], with_for_update=True)
    if t is None:
        return VerifyTicketOut(result="invalid", message="Ticket not found.")
    info = {"section": t.section_name, "row": t.row_label, "number": t.number, "holder": t.holder_name}
    if t.checked_in_at:
        await db.commit()
        return VerifyTicketOut(result="already_used", message=f"Already scanned at {t.checked_in_at:%H:%M}.", ticket=info)
    t.checked_in_at = utcnow()
    await db.commit()
    return VerifyTicketOut(result="valid", message="Welcome! Ticket checked in.", ticket=info)
