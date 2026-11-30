"""Seat holds: the code that guarantees two people can never hold the same seat.

How a hold works, inside ONE database transaction:
1. Lock the requested event_seats rows with SELECT ... FOR UPDATE NOWAIT.
   If another request has them locked right now, Postgres refuses at once (we answer 409)
   instead of making the second person wait.
2. Check every locked seat is free: 'available', or 'held' by a hold that has expired.
3. Create a Reservation (expires in HOLD_MINUTES) and mark the seats 'held'.
4. Commit. Only now do other requests see the change.

A unique (event_id, seat_id) row per seat plus the row lock means the check in step 2
and the write in step 3 can't be interleaved with another request: a double hold is impossible.
"""
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models import Event, EventSeat, Reservation, Seat, Section, TicketPricing

LOCK_NOT_AVAILABLE = "55P03"  # Postgres error code for NOWAIT lock failures


class BookingError(Exception):
    def __init__(self, status: int, code: str, message: str, seats: list[int] | None = None):
        super().__init__(message)
        self.status, self.code, self.message, self.seats = status, code, message, seats or []


@dataclass
class HeldSeat:
    seq: int
    section: str
    row: str
    number: int
    tier: str
    price_paise: int


def utcnow() -> datetime:
    return datetime.now(UTC)


def _is_lock_error(err: DBAPIError) -> bool:
    orig = err.orig
    return LOCK_NOT_AVAILABLE in (getattr(orig, "sqlstate", None), getattr(orig, "pgcode", None)) or (
        "could not obtain lock" in str(orig)
    )


async def _free_seats_of(db: AsyncSession, reservation_ids: list[str], new_reservation_status: str) -> None:
    """Return the seats of these holds to 'available' and close the holds."""
    if not reservation_ids:
        return
    await db.execute(
        update(EventSeat)
        .where(EventSeat.reservation_id.in_(reservation_ids), EventSeat.status == "held")
        .values(status="available", reservation_id=None, version=EventSeat.version + 1)
    )
    await db.execute(
        update(Reservation).where(Reservation.id.in_(reservation_ids)).values(status=new_reservation_status)
    )


async def hold_seats(db: AsyncSession, user_id: str, event_id: str, seqs: list[int]) -> tuple[Reservation, list[HeldSeat]]:
    seqs = sorted(set(seqs))
    if not 1 <= len(seqs) <= settings.max_seats_per_hold:
        raise BookingError(422, "BAD_SEAT_COUNT", f"Pick between 1 and {settings.max_seats_per_hold} seats.")
    if await db.get(Event, event_id) is None:
        raise BookingError(404, "EVENT_NOT_FOUND", "Event not found.")
    now = utcnow()

    # One basket per person per event: a new hold replaces your previous one.
    previous = (await db.scalars(
        select(Reservation.id).where(
            Reservation.user_id == user_id, Reservation.event_id == event_id, Reservation.status == "active"
        )
    )).all()
    await _free_seats_of(db, list(previous), "released")

    stmt = (
        select(EventSeat, Seat, Section)
        .join(Seat, EventSeat.seat_id == Seat.id)
        .join(Section, Seat.section_id == Section.id)
        .where(EventSeat.event_id == event_id, Seat.seq.in_(seqs))
        .order_by(EventSeat.id)  # always lock in the same order: avoids deadlocks
        .with_for_update(nowait=True, of=EventSeat)
    )
    try:
        rows = (await db.execute(stmt)).all()
    except DBAPIError as err:
        await db.rollback()
        if _is_lock_error(err):
            raise BookingError(409, "SEAT_UNAVAILABLE", "Someone else is booking one of these seats right now.", seqs) from None
        raise
    if len(rows) != len(seqs):
        await db.rollback()
        raise BookingError(422, "UNKNOWN_SEAT", "One or more seats do not exist for this event.")

    held_by = {es.reservation_id for es, _, _ in rows if es.status == "held" and es.reservation_id}
    expired = set()
    if held_by:
        expired = set((await db.scalars(
            select(Reservation.id).where(Reservation.id.in_(held_by), Reservation.expires_at <= now)
        )).all())
    taken = [
        seat.seq for es, seat, _ in rows
        if not (es.status == "available" or (es.status == "held" and es.reservation_id in expired))
    ]
    if taken:
        await db.rollback()
        raise BookingError(409, "SEAT_UNAVAILABLE", "Some of these seats were just taken.", taken)

    prices = dict((await db.execute(
        select(TicketPricing.tier, TicketPricing.price_paise).where(TicketPricing.event_id == event_id)
    )).all())
    held = [HeldSeat(seat.seq, sec.name, seat.row_label, seat.number, sec.tier, prices.get(sec.tier, 0)) for _, seat, sec in rows]

    reservation = Reservation(
        user_id=user_id, event_id=event_id, total_paise=sum(h.price_paise for h in held),
        expires_at=now + timedelta(minutes=settings.hold_minutes),
    )
    db.add(reservation)
    await db.flush()
    for es, _, _ in rows:
        es.status, es.reservation_id, es.version = "held", reservation.id, es.version + 1
    await db.commit()
    return reservation, held


async def held_seats(db: AsyncSession, reservation_id: str) -> list[HeldSeat]:
    rows = await db.execute(
        select(Seat, Section, TicketPricing.price_paise)
        .join(EventSeat, EventSeat.seat_id == Seat.id)
        .join(Section, Seat.section_id == Section.id)
        .join(Reservation, Reservation.id == EventSeat.reservation_id)
        .join(TicketPricing, (TicketPricing.event_id == Reservation.event_id) & (TicketPricing.tier == Section.tier))
        .where(EventSeat.reservation_id == reservation_id)
        .order_by(Seat.seq)
    )
    return [HeldSeat(s.seq, sec.name, s.row_label, s.number, sec.tier, price) for s, sec, price in rows]


async def release_hold(db: AsyncSession, user_id: str, reservation_id: str) -> None:
    res = await db.get(Reservation, reservation_id, with_for_update=True)
    if res is None or res.user_id != user_id:
        raise BookingError(404, "HOLD_NOT_FOUND", "Hold not found.")
    if res.status == "active":
        await _free_seats_of(db, [res.id], "released")
    await db.commit()


async def expire_holds(db: AsyncSession) -> int:
    """Free the seats of every hold past its expiry. Runs in the background every 30 s."""
    ids = (await db.scalars(
        select(Reservation.id).where(Reservation.status == "active", Reservation.expires_at <= utcnow())
    )).all()
    await _free_seats_of(db, list(ids), "expired")
    await db.commit()
    return len(ids)
