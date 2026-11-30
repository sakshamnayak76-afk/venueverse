"""Admin dashboard API."""
from .test_checkout import hold
from .test_holds import API, free_seats, sign_in

AHMEDABAD_TIERS = [{"name": n, "pricePaise": p} for n, p in
                   [("Lower tier", 200000), ("Pavilion", 500000), ("Corporate box", 2000000), ("Upper tier", 80000)]]


def admin(client):
    token = client.post(f"{API}/auth/dev-login", json={"name": "Admin", "email": "admin@venueverse.dev"}).json()["token"]
    return {"Authorization": f"Bearer {token}"}


def test_admin_routes_need_the_admin_role(client):
    assert client.get(f"{API}/admin/summary").status_code == 401
    assert client.get(f"{API}/admin/summary", headers=sign_in(client)).status_code == 403
    assert client.get(f"{API}/admin/summary", headers=admin(client)).status_code == 200


def test_summary_counts_a_new_booking(client):
    a = admin(client)
    before = client.get(f"{API}/admin/summary", headers=a).json()
    me = sign_in(client, "Buyer")
    h = hold(client, me, free_seats(client, 2, skip=2000))
    order = client.post(f"{API}/payments/order", json={"holdId": h["id"]}, headers=me).json()
    code = client.post(f"{API}/payments/mock-pay", json={"orderId": order["orderId"]}, headers=me).json()["bookingCode"]

    after = client.get(f"{API}/admin/summary", headers=a).json()
    assert after["totals"]["tickets"] == before["totals"]["tickets"] + 2
    assert after["totals"]["revenuePaise"] == before["totals"]["revenuePaise"] + order["amountPaise"]
    assert after["recentBookings"][0]["code"] == code
    ev = next(e for e in after["events"] if e["id"] == "demo-basketball-chennai")
    assert ev["seatTotal"] == 7761 and ev["booked"] >= 2


def test_update_prices(client):
    a = admin(client)
    r = client.put(f"{API}/admin/events/demo-test-dharamshala/prices", headers=a,
                   json={"tiers": [{"name": "General", "pricePaise": 60000}]})
    assert r.status_code == 200
    assert client.get(f"{API}/events/demo-test-dharamshala").json()["tiers"][0]["pricePaise"] == 60000
    bad = client.put(f"{API}/admin/events/demo-test-dharamshala/prices", headers=a,
                     json={"tiers": [{"name": "Nope", "pricePaise": 100}]})
    assert bad.status_code == 422


def test_create_event_at_a_3d_venue_gets_every_seat(client):
    a = admin(client)
    tiers = client.get(f"{API}/admin/venues/narendra-modi-stadium/tiers", headers=a).json()["tiers"]
    assert set(tiers) == {"Lower tier", "Pavilion", "Corporate box", "Upper tier"}

    missing = client.post(f"{API}/admin/events", headers=a, json={
        "title": "Test Match", "category": "cricket", "venueId": "narendra-modi-stadium",
        "startsAt": "2027-11-01T09:30:00+05:30", "tiers": AHMEDABAD_TIERS[:1]})
    assert missing.status_code == 422 and "Pavilion" in missing.text

    r = client.post(f"{API}/admin/events", headers=a, json={
        "title": "Test Match Day 1", "category": "cricket", "venueId": "narendra-modi-stadium",
        "startsAt": "2027-11-01T09:30:00+05:30", "tiers": AHMEDABAD_TIERS})
    assert r.status_code == 201, r.text
    avail = client.get(f"{API}/events/{r.json()['id']}/availability").json()
    assert avail["total"] == 131274 and avail["available"] == 131274


def test_create_event_needs_a_time_zone(client):
    r = client.post(f"{API}/admin/events", headers=admin(client), json={
        "title": "Gig", "category": "concert", "venueId": "dy-patil-stadium",
        "startsAt": "2027-11-01T19:00:00", "tiers": [{"name": "GA", "pricePaise": 150000}]})
    assert r.status_code == 422
