"""Checkout: create a payment order for a hold, then confirm it (browser callback or webhook)."""
import json
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import CurrentUser
from app.db import get_session
from app.models import Event, Payment
from app.schemas import Out
from app.services import checkout_service as checkout
from app.services.booking_service import BookingError
from app.services.payment_providers import PaymentConfigError, RazorpayProvider, get_provider

router = APIRouter(prefix="/payments", tags=["payments"])
DB = Annotated[AsyncSession, Depends(get_session)]


class OrderIn(Out):
    hold_id: str


class OrderOut(Out):
    payment_id: str
    provider: str
    order_id: str
    key_id: str
    amount_paise: int
    currency: str = "INR"
    breakdown: dict
    description: str
    prefill: dict


class VerifyIn(Out):
    order_id: str
    payment_id: str
    signature: str


class MockPayIn(Out):
    order_id: str


class PaidOut(Out):
    booking_code: str


def _fail(err: BookingError):
    raise HTTPException(err.status, {"code": err.code, "message": err.message, "seats": err.seats})


async def _payment_for(db: AsyncSession, order_id: str, user_id: str | None = None) -> Payment:
    p = await db.scalar(select(Payment).where(Payment.provider_order_id == order_id))
    if p is None or (user_id and p.user_id != user_id):
        raise HTTPException(404, "Payment not found")
    return p


@router.post("/order", response_model=OrderOut)
async def create_order(body: OrderIn, user: CurrentUser, db: DB):
    try:
        payment, res = await checkout.start_checkout(db, user, body.hold_id)
    except BookingError as err:
        _fail(err)
    except PaymentConfigError as err:
        raise HTTPException(503, str(err)) from None
    event = await db.get(Event, res.event_id)
    return OrderOut(
        payment_id=payment.id, provider=payment.provider, order_id=payment.provider_order_id,
        key_id=get_provider().key_id, amount_paise=payment.amount_paise, breakdown=payment.breakdown,
        description=f"{event.title} · {payment.breakdown['seatCount']} seat(s)",
        prefill={"name": user.name, "email": user.email},
    )


@router.post("/verify", response_model=PaidOut)
async def verify(body: VerifyIn, user: CurrentUser, db: DB):
    """Razorpay Checkout success callback. The signature proves Razorpay really processed it."""
    provider = get_provider()
    if not isinstance(provider, RazorpayProvider):
        raise HTTPException(400, "Razorpay is not the active payment provider")
    payment = await _payment_for(db, body.order_id, user.id)
    if not provider.payment_signature_ok(payment.provider_order_id, body.payment_id, body.signature):
        raise HTTPException(400, {"code": "BAD_SIGNATURE", "message": "Payment could not be verified."})
    try:
        booking = await checkout.confirm_payment(db, payment.id, body.payment_id)
    except BookingError as err:
        _fail(err)
    return PaidOut(booking_code=booking.code)


@router.post("/mock-pay", response_model=PaidOut)
async def mock_pay(body: MockPayIn, user: CurrentUser, db: DB):
    """Local test checkout only (PAYMENT_PROVIDER=mock). Never available in production."""
    if settings.payment_provider != "mock" or settings.environment == "production":
        raise HTTPException(404, "Not available")
    payment = await _payment_for(db, body.order_id, user.id)
    try:
        booking = await checkout.confirm_payment(db, payment.id, f"pay_mock_{payment.id[:12]}")
    except BookingError as err:
        _fail(err)
    return PaidOut(booking_code=booking.code)


@router.post("/webhook", include_in_schema=False)
async def razorpay_webhook(request: Request, db: DB, x_razorpay_signature: str = Header("")):
    """Backup confirmation from Razorpay's servers, e.g. if the buyer closed the tab right after paying."""
    provider = get_provider()
    raw = await request.body()  # verify the RAW bytes, before any JSON parsing
    if not isinstance(provider, RazorpayProvider) or not provider.webhook_signature_ok(raw, x_razorpay_signature):
        raise HTTPException(400, "Bad signature")
    event = json.loads(raw)
    if event.get("event") in ("payment.captured", "order.paid"):
        entity = event["payload"]["payment"]["entity"]
        payment = await db.scalar(select(Payment).where(Payment.provider_order_id == entity["order_id"]))
        if payment:
            try:
                await checkout.confirm_payment(db, payment.id, entity["id"])
            except BookingError:
                pass  # already flagged (e.g. needs_refund); Razorpay must still get a 200
    return {"ok": True}
