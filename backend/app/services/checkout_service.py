"""Turning a paid hold into a booking with tickets.

start_checkout:   hold -> Payment(created) + provider order. Extends the hold for the payment window.
confirm_payment:  Payment(created) -> Booking + Tickets, seats 'booked', hold 'converted'.
                  Idempotent: the browser callback and the Razorpay webhook may both arrive;
                  the second one just returns the booking the first one made.
"""
import secrets
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models import Booking, Event, EventSeat, Payment, Reservation, Seat, Ticket, User
from app.services import pricing_service
from app.services.booking_service import BookingError, held_seats, utcnow
from app.services.payment_providers import get_provider

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O or 1/I, easy to read out


def _booking_code() -> str:
    return "VV-" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))


async def quote_for_hold(db: AsyncSession, res: Reservation) -> dict:
    event = await db.get(Event, res.event_id)
    seats = await held_seats(db, res.id)
    return pricing_service.quote(event.category_id, [s.price_paise for s in seats])


async def start_checkout(db: AsyncSession, user: User, hold_id: str) -> tuple[Payment, Reservation]:
    res = await db.get(Reservation, hold_id, with_for_update=True)
    if res is None or res.user_id != user.id:
        raise BookingError(404, "HOLD_NOT_FOUND", "Hold not found.")
    if res.status != "active" or res.expires_at <= utcnow():
        raise BookingError(410, "HOLD_EXPIRED", "Your hold has expired. Please pick your seats again.")

    # Re-use an unfinished payment for this hold instead of creating a second order.
    existing = await db.scalar(select(Payment).where(Payment.reservation_id == res.id, Payment.status == "created"))
    if existing:
        await db.commit()
        return existing, res

    breakdown = await quote_for_hold(db, res)
    provider = get_provider()
    order_id = await provider.create_order(breakdown["totalPaise"], receipt=res.id)
    payment = Payment(
        reservation_id=res.id, user_id=user.id, provider=provider.name, provider_order_id=order_id,
        amount_paise=breakdown["totalPaise"], breakdown=breakdown,
    )
    db.add(payment)
    # Give the person time to finish paying.
    res.expires_at = max(res.expires_at, utcnow() + timedelta(minutes=settings.payment_window_minutes))
    await db.commit()
    return payment, res


async def confirm_payment(db: AsyncSession, payment_id: str, provider_payment_id: str) -> Booking:
    payment = await db.get(Payment, payment_id, with_for_update=True)
    if payment is None:
        raise BookingError(404, "PAYMENT_NOT_FOUND", "Payment not found.")
    if payment.status == "captured":
        booking = await db.scalar(select(Booking).where(Booking.payment_id == payment.id))
        await db.commit()
        return booking

    res = await db.get(Reservation, payment.reservation_id, with_for_update=True)
    rows = (await db.execute(
        select(EventSeat, Seat.seq).join(Seat, EventSeat.seat_id == Seat.id)
        .where(EventSeat.reservation_id == res.id, EventSeat.status == "held")
        .order_by(EventSeat.id).with_for_update(of=EventSeat)
    )).all()
    seats = await held_seats(db, res.id)
    if res.status not in ("active", "expired") or len(rows) != payment.breakdown["seatCount"]:
        # Paid, but the hold lapsed and the seats went to someone else: flag for refund.
        payment.status, payment.provider_payment_id = "needs_refund", provider_payment_id
        await db.commit()
        raise BookingError(409, "SEATS_LOST", "Payment received but the hold had expired. It will be refunded.")

    user = await db.get(User, payment.user_id)
    booking = Booking(
        code=_booking_code(), user_id=user.id, event_id=res.event_id, reservation_id=res.id,
        payment_id=payment.id, total_paise=payment.amount_paise, breakdown=payment.breakdown,
    )
    db.add(booking)
    await db.flush()
    by_seq = {s.seq: s for s in seats}
    for row, seq in rows:
        s = by_seq[seq]
        db.add(Ticket(
            booking_id=booking.id, event_seat_id=row.id, seat_seq=s.seq, section_name=s.section,
            row_label=s.row, number=s.number, tier=s.tier, price_paise=s.price_paise, holder_name=user.name,
        ))
        row.status, row.version = "booked", row.version + 1
    res.status = "converted"
    payment.status, payment.provider_payment_id = "captured", provider_payment_id
    await db.commit()
    return booking
