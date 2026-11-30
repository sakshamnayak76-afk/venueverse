import re

API = "/api/v1"


def test_categories(client):
    slugs = [c["slug"] for c in client.get(f"{API}/categories").json()]
    assert slugs == ["cricket", "football", "concert", "indoor"]


def test_every_venue_has_a_source_and_check_date(client):
    venues = client.get(f"{API}/venues").json()
    assert len(venues) == 16
    for v in venues:
        assert v["sourceUrl"].startswith("https://")
        assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", v["checkedAt"])
    capacities = [v["capacity"] for v in venues]
    assert capacities == sorted(capacities, reverse=True)


def test_filter_events_by_category_and_city(client):
    events = client.get(f"{API}/events", params={"category": "cricket", "city": "Kolkata"}).json()
    assert [e["id"] for e in events] == ["demo-t20-kolkata"]


def test_search_events_by_venue_name(client):
    events = client.get(f"{API}/events", params={"q": "wankhede"}).json()
    assert [e["venueName"] for e in events] == ["Wankhede Stadium"]


def test_events_are_demo_with_whole_paise_prices(client):
    for summary in client.get(f"{API}/events").json():
        event = client.get(f"{API}/events/{summary['id']}").json()
        assert event["sourceType"] == "demo"
        assert event["tiers"]
        assert all(isinstance(t["pricePaise"], int) for t in event["tiers"])
        assert event["fromPricePaise"] == min(t["pricePaise"] for t in event["tiers"])


def test_unknown_event_is_404(client):
    assert client.get(f"{API}/events/does-not-exist").status_code == 404


def test_layout_never_exceeds_capacity(client):
    layout = client.get(f"{API}/venues/jn-indoor-stadium-chennai/layout").json()
    assert layout["seatTotal"] == len(layout["seats"]) <= layout["capacity"]
    assert layout["sourceType"] == "derived"
    n = len(layout["sections"])
    assert all(0 <= s[0] < n for s in layout["seats"])


def test_venue_without_layout_is_404(client):
    assert client.get(f"{API}/venues/eden-gardens/layout").status_code == 404


def test_availability_adds_up(client):
    a = client.get(f"{API}/events/demo-basketball-chennai/availability").json()
    assert a["total"] == 7761
    assert a["available"] + len(a["booked"]) == a["total"]
    assert 0 < len(a["booked"]) < a["total"]


def test_only_venues_with_a_layout_say_so(client):
    flags = {v["id"]: v["hasLayout"] for v in client.get(f"{API}/venues").json()}
    assert flags["jn-indoor-stadium-chennai"] is True
    assert flags["eden-gardens"] is False
