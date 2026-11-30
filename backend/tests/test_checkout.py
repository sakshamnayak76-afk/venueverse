"""Payment -> booking -> tickets, for the mock provider and for Razorpay (with its network call stubbed)."""
import hashlib
import hmac
import json
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update

from app.api.v1.bookings import ticket_token
from app.core.config import settings
from app.models import Booking, Payment, Reservation, Ticket
from app.services.booking_service import expire_holds
from app.services.payment_providers import RazorpayProvider

from .test_holds import API, EVENT, free_seats, on_own_loop, sign_in


def hold(client, headers, seats):
    r = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": seats}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def test_mock_checkout_makes_a_booking_with_qr_tickets(client):
    me = sign_in(client, "Meera")
    seats = free_seats(client, 2, skip=1000)
    h = hold(client, me, seats)

    order = client.post(f"{API}/payments/order", json={"holdId": h["id"]}, headers=me).json()
    assert order["provider"] == "mock"
    assert order["amountPaise"] == h["breakdown"]["totalPaise"] == order["breakdown"]["totalPaise"]

    paid = client.post(f"{API}/payments/mock-pay", json={"orderId": order["orderId"]}, headers=me)
    assert paid.status_code == 200, paid.text
    code = paid.json()["bookingCode"]
    assert code.startswith("VV-")

    # Paying twice (e.g. callback + webhook) returns the same booking.
    again = client.post(f"{API}/payments/mock-pay", json={"orderId": order["orderId"]}, headers=me)
    assert again.json()["bookingCode"] == code

    booking = client.get(f"{API}/bookings/{code}", headers=me).json()
    assert [t["holderName"] for t in booking["tickets"]] == ["Meera", "Meera"]
    assert all(t["qrSvg"].startswith("<svg") for t in booking["tickets"])
    assert booking["totalPaise"] == order["amountPaise"]
    assert code in [b["code"] for b in client.get(f"{API}/me/bookings", headers=me).json()]

    booked = set(client.get(f"{API}/events/{EVENT}/availability").json()["booked"])
    assert set(seats) <= booked
    assert client.get(f"{API}/holds/current", params={"event_id": EVENT}, headers=me).json() is None
    assert client.get(f"{API}/bookings/{code}", headers=sign_in(client, "Nosy")).status_code == 404


def test_cannot_pay_for_an_expired_hold(client):
    me = sign_in(client)
    h = hold(client, me, free_seats(client, 1, skip=1100))

    async def expire(Session):
        async with Session() as db:
            await db.execute(update(Reservation).where(Reservation.id == h["id"])
                             .values(expires_at=datetime.now(UTC) - timedelta(seconds=1)))
            await db.commit()
    on_own_loop(expire)
    r = client.post(f"{API}/payments/order", json={"holdId": h["id"]}, headers=me)
    assert r.status_code == 410


def test_paid_after_seats_were_lost_is_flagged_for_refund(client):
    slow, fast = sign_in(client, "Slow"), sign_in(client, "Fast")
    seat = free_seats(client, 1, skip=1200)
    h = hold(client, slow, seat)
    order = client.post(f"{API}/payments/order", json={"holdId": h["id"]}, headers=slow).json()

    async def lapse(Session):  # the payment window runs out and the expiry job frees the seat
        async with Session() as db:
            await db.execute(update(Reservation).where(Reservation.id == h["id"])
                             .values(expires_at=datetime.now(UTC) - timedelta(seconds=1)))
            await db.commit()
            await expire_holds(db)
    on_own_loop(lapse)
    hold(client, fast, seat)  # someone else takes it

    r = client.post(f"{API}/payments/mock-pay", json={"orderId": order["orderId"]}, headers=slow)
    assert r.status_code == 409 and r.json()["detail"]["code"] == "SEATS_LOST"

    async def status(Session):
        async with Session() as db:
            return await db.scalar(select(Payment.status).where(Payment.provider_order_id == order["orderId"]))
    assert on_own_loop(status) == "needs_refund"


def test_gate_check_in(client):
    me = sign_in(client, "Kiran")
    h = hold(client, me, free_seats(client, 1, skip=1300))
    order = client.post(f"{API}/payments/order", json={"holdId": h["id"]}, headers=me).json()
    code = client.post(f"{API}/payments/mock-pay", json={"orderId": order["orderId"]}, headers=me).json()["bookingCode"]

    async def token(Session):
        async with Session() as db:
            b = await db.scalar(select(Booking).where(Booking.code == code))
            t = await db.scalar(select(Ticket).where(Ticket.booking_id == b.id))
            return ticket_token(t, b)
    qr = on_own_loop(token)

    admin = {"Authorization": "Bearer " + client.post(
        f"{API}/auth/dev-login", json={"name": "Gate", "email": "admin@venueverse.dev"}).json()["token"]}
    assert client.post(f"{API}/tickets/verify", json={"token": qr}, headers=me).status_code == 403
    assert client.post(f"{API}/tickets/verify", json={"token": qr}, headers=admin).json()["result"] == "valid"
    assert client.post(f"{API}/tickets/verify", json={"token": qr}, headers=admin).json()["result"] == "already_used"
    assert client.post(f"{API}/tickets/verify", json={"token": "fake"}, headers=admin).json()["result"] == "invalid"


# ---------------- Razorpay (network call stubbed; signatures computed exactly as Razorpay does) ----

KEY_SECRET, WEBHOOK_SECRET = "test_secret_123", "whsec_456"


def use_razorpay(monkeypatch, order_id):
    monkeypatch.setattr(settings, "payment_provider", "razorpay")
    monkeypatch.setattr(settings, "razorpay_key_id", "rzp_test_abc")
    monkeypatch.setattr(settings, "razorpay_key_secret", KEY_SECRET)
    monkeypatch.setattr(settings, "razorpay_webhook_secret", WEBHOOK_SECRET)

    async def fake_create_order(self, amount_paise, receipt):
        return order_id
    monkeypatch.setattr(RazorpayProvider, "create_order", fake_create_order)


def sign(secret, message: bytes):
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def test_razorpay_signature_is_checked(client, monkeypatch):
    use_razorpay(monkeypatch, "order_rzp_test_1")
    me = sign_in(client)
    h = hold(client, me, free_seats(client, 1, skip=1400))
    order = client.post(f"{API}/payments/order", json={"holdId": h["id"]}, headers=me).json()
    assert order["keyId"] == "rzp_test_abc"

    bad = client.post(f"{API}/payments/verify", headers=me,
                      json={"orderId": order["orderId"], "paymentId": "pay_1", "signature": "0" * 64})
    assert bad.status_code == 400

    good_sig = sign(KEY_SECRET, f"{order['orderId']}|pay_1".encode())
    ok = client.post(f"{API}/payments/verify", headers=me,
                     json={"orderId": order["orderId"], "paymentId": "pay_1", "signature": good_sig})
    assert ok.status_code == 200 and ok.json()["bookingCode"].startswith("VV-")
    assert client.post(f"{API}/payments/mock-pay", json={"orderId": order["orderId"]}, headers=me).status_code == 404


def test_razorpay_webhook_confirms_when_the_browser_never_calls_back(client, monkeypatch):
    use_razorpay(monkeypatch, "order_rzp_test_2")
    me = sign_in(client)
    h = hold(client, me, free_seats(client, 1, skip=1500))
    order = client.post(f"{API}/payments/order", json={"holdId": h["id"]}, headers=me).json()

    body = json.dumps({"event": "payment.captured", "payload": {"payment": {"entity": {
        "id": "pay_2", "order_id": order["orderId"]}}}}).encode()
    assert client.post(f"{API}/payments/webhook", content=body,
                       headers={"X-Razorpay-Signature": "nope"}).status_code == 400
    r = client.post(f"{API}/payments/webhook", content=body,
                    headers={"X-Razorpay-Signature": sign(WEBHOOK_SECRET, body), "Content-Type": "application/json"})
    assert r.status_code == 200
    assert len(client.get(f"{API}/me/bookings", headers=me).json()) == 1
