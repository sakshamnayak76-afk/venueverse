"""Seat holds: sign-in required, conflicts refused, expiry, and the race test."""
import asyncio
import os
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import update
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.models import Reservation, User
from app.services import booking_service as booking

API = "/api/v1"
EVENT = "demo-basketball-chennai"


def sign_in(client, name="Asha"):
    email = f"{name.lower()}-{uuid.uuid4().hex[:8]}@example.com"
    body = client.post(f"{API}/auth/dev-login", json={"name": name, "email": email}).json()
    return {"Authorization": f"Bearer {body['token']}"}


def free_seats(client, n, skip=0):
    taken = set(client.get(f"{API}/events/{EVENT}/availability").json()["booked"])
    free = [i for i in range(7761) if i not in taken]
    return free[skip : skip + n]


def on_own_loop(fn):
    """Run fn(session_factory) on a fresh event loop with its own engine (direct DB access in tests)."""

    async def main():
        engine = create_async_engine(os.environ["DATABASE_URL"])
        try:
            return await fn(async_sessionmaker(engine, expire_on_commit=False))
        finally:
            await engine.dispose()

    return asyncio.run(main())


def test_holding_needs_sign_in(client):
    r = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": free_seats(client, 1)})
    assert r.status_code == 401


def test_me_returns_the_signed_in_user(client):
    headers = sign_in(client, "Ravi")
    assert client.get(f"{API}/auth/me", headers=headers).json()["name"] == "Ravi"
    assert client.get(f"{API}/auth/me", headers={"Authorization": "Bearer nonsense"}).status_code == 401


def test_hold_blocks_others_until_released(client):
    alice, bob = sign_in(client, "Alice"), sign_in(client, "Bob")
    seats = free_seats(client, 2, skip=100)

    r = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": seats}, headers=alice)
    assert r.status_code == 201, r.text
    hold = r.json()
    assert [s["seq"] for s in hold["seats"]] == seats
    assert hold["totalPaise"] == sum(s["pricePaise"] for s in hold["seats"])
    assert set(seats) <= set(client.get(f"{API}/events/{EVENT}/availability").json()["booked"])

    clash = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": seats[:1]}, headers=bob)
    assert clash.status_code == 409
    assert clash.json()["detail"]["code"] == "SEAT_UNAVAILABLE"
    assert clash.json()["detail"]["seats"] == seats[:1]

    assert client.delete(f"{API}/holds/{hold['id']}", headers=alice).status_code == 204
    retry = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": seats[:1]}, headers=bob)
    assert retry.status_code == 201
    client.delete(f"{API}/holds/{retry.json()['id']}", headers=bob)


def test_only_the_owner_can_release(client):
    alice, bob = sign_in(client, "Alice"), sign_in(client, "Bob")
    hold = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": free_seats(client, 1, skip=200)}, headers=alice).json()
    assert client.delete(f"{API}/holds/{hold['id']}", headers=bob).status_code == 404
    client.delete(f"{API}/holds/{hold['id']}", headers=alice)


def test_a_new_hold_replaces_your_previous_one(client):
    alice = sign_in(client, "Alice")
    first, second = free_seats(client, 2, skip=300)
    client.post(f"{API}/holds", json={"eventId": EVENT, "seats": [first]}, headers=alice)
    hold = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": [second]}, headers=alice).json()
    booked = set(client.get(f"{API}/events/{EVENT}/availability").json()["booked"])
    assert first not in booked and second in booked
    assert client.get(f"{API}/holds/current", params={"event_id": EVENT}, headers=alice).json()["id"] == hold["id"]
    client.delete(f"{API}/holds/{hold['id']}", headers=alice)


def test_expired_holds_free_their_seats(client):
    alice, bob = sign_in(client, "Alice"), sign_in(client, "Bob")
    seat = free_seats(client, 1, skip=400)
    hold = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": seat}, headers=alice).json()

    async def expire_now(Session):
        async with Session() as db:
            await db.execute(update(Reservation).where(Reservation.id == hold["id"])
                             .values(expires_at=datetime.now(UTC) - timedelta(seconds=1)))
            await db.commit()
    on_own_loop(expire_now)

    assert seat[0] not in client.get(f"{API}/events/{EVENT}/availability").json()["booked"]
    taken = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": seat}, headers=bob)
    assert taken.status_code == 201  # an expired hold doesn't block anyone
    client.delete(f"{API}/holds/{taken.json()['id']}", headers=bob)


def test_too_many_seats_is_refused(client):
    r = client.post(f"{API}/holds", json={"eventId": EVENT, "seats": free_seats(client, 7, skip=500)}, headers=sign_in(client))
    assert r.status_code == 422


def test_twenty_people_racing_for_one_seat_only_one_wins(client):
    seat = free_seats(client, 1, skip=600)

    async def race(Session):
        async with Session() as db:
            users = [User(email=f"racer{i}-{uuid.uuid4().hex[:6]}@example.com", name=f"Racer {i}") for i in range(20)]
            db.add_all(users)
            await db.commit()

        async def attempt(user_id):
            async with Session() as db:
                try:
                    res, _ = await booking.hold_seats(db, user_id, EVENT, seat)
                    return res.id
                except booking.BookingError as err:
                    assert err.status == 409
                    return None

        results = await asyncio.gather(*(attempt(u.id) for u in users))
        winners = [r for r in results if r]
        async with Session() as db:  # clean up
            for u in users:
                for rid in winners:
                    try:
                        await booking.release_hold(db, u.id, rid)
                    except booking.BookingError:
                        pass
        return winners

    winners = on_own_loop(race)
    assert len(winners) == 1


def test_dev_sign_in_is_refused_in_production(monkeypatch):
    import pytest
    from fastapi.testclient import TestClient

    from app.core.config import settings
    from app.main import app

    monkeypatch.setattr(settings, "environment", "production")
    with pytest.raises(RuntimeError, match="AUTH_MODE=dev"), TestClient(app):
        pass
