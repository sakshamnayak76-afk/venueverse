"""Seat holds: POST to hold up to 6 seats for 10 minutes, DELETE to release."""
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import CurrentUser
from app.db import get_session
from app.models import Event, Reservation
from app.schemas import Out
from app.services import booking_service as booking
from app.services import pricing_service

router = APIRouter(prefix="/holds", tags=["holds"])
DB = Annotated[AsyncSession, Depends(get_session)]


class HoldIn(Out):
    event_id: str
    seats: list[int] = Field(min_length=1, description="Seat positions (layout index) to hold")


class HoldSeatOut(Out):
    seq: int
    section: str
    row: str
    number: int
    tier: str
    price_paise: int


class HoldOut(Out):
    id: str
    event_id: str
    status: str
    total_paise: int
    expires_at: datetime
    seats: list[HoldSeatOut]
    breakdown: dict  # tickets + GST + booking fee, as it will be charged


def _raise(err: booking.BookingError):
    raise HTTPException(err.status, {"code": err.code, "message": err.message, "seats": err.seats})


async def _out(db: AsyncSession, res: Reservation, seats: list[booking.HeldSeat]) -> HoldOut:
    event = await db.get(Event, res.event_id)
    return HoldOut(
        id=res.id, event_id=res.event_id, status=res.status, total_paise=res.total_paise, expires_at=res.expires_at,
        seats=[HoldSeatOut(**vars(s)) for s in seats],
        breakdown=pricing_service.quote(event.category_id, [s.price_paise for s in seats]),
    )


@router.post("", response_model=HoldOut, status_code=201)
async def create_hold(body: HoldIn, user: CurrentUser, db: DB):
    try:
        res, seats = await booking.hold_seats(db, user.id, body.event_id, body.seats)
    except booking.BookingError as err:
        _raise(err)
    return await _out(db, res, seats)


@router.get("/current", response_model=HoldOut | None)
async def current_hold(event_id: str, user: CurrentUser, db: DB):
    """Your active, unexpired hold for this event (or null). Lets a page reload keep the basket."""
    res = await db.scalar(
        select(Reservation).where(
            Reservation.user_id == user.id, Reservation.event_id == event_id, Reservation.status == "active",
            Reservation.expires_at > booking.utcnow(),
        )
    )
    return await _out(db, res, await booking.held_seats(db, res.id)) if res else None


@router.delete("/{hold_id}", status_code=204)
async def release(hold_id: str, user: CurrentUser, db: DB):
    try:
        await booking.release_hold(db, user.id, hold_id)
    except booking.BookingError as err:
        _raise(err)
    return Response(status_code=204)
