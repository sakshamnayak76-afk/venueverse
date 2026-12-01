"""AI seat agent: rule parsing, ranking, the API, and the LLM path with a fake model."""
import pytest

from app.agent import graph as agent_graph
from app.agent.intent import Intent, parse_rules
from app.agent.ranking import fits, rank
from app.agent.tools import EventHit, Option

API = "/api/v1"
CITIES = ["Chennai", "Kolkata", "Navi Mumbai", "Jaipur"]


@pytest.mark.parametrize(("text", "expected"), [
    ("2 tickets for basketball in Chennai, budget ₹2,000, good view",
     {"category": "indoor", "city": "Chennai", "budget_paise": 200000, "quantity": 2, "preferences": ["view"]}),
    ("cricket in kolkata under 1.5k", {"category": "cricket", "city": "Kolkata", "budget_paise": 150000}),
    ("four of us want a cheap concert", {"category": "concert", "quantity": 4, "preferences": ["cheap"]}),
    ("rs 800 per ticket football", {"category": "football", "budget_paise": 80000, "budget_is_per_seat": True}),
])
def test_rule_parser(text, expected):
    got = parse_rules(text, CITIES).model_dump()
    for key, value in expected.items():
        assert got[key] == value, key


HIT = EventHit("e", "Match", "indoor", "Arena", "Chennai", "2027-01-01", True)


def opt(sec, price, view, block=10, left=50):
    return Option(HIT, "T", price, sec, sec, left, block, "A", view)


def test_ranking_respects_budget_and_seats_together():
    intent = Intent(quantity=2, budget_paise=2000_00)
    options = [opt("cheap", 500_00, 40), opt("great", 900_00, 90), opt("pricey", 3000_00, 99), opt("split", 600_00, 80, block=1)]
    assert not fits(options[2], intent)  # over budget
    assert not fits(options[3], intent)  # no two seats side by side
    assert [o.section_id for o in rank(options, intent)] == ["great", "cheap"]


def test_view_preference_beats_price_and_cheap_preference_beats_view():
    options = [opt("cheap", 300_00, 30), opt("view", 900_00, 95)]
    assert rank(options, Intent(preferences=["view"]))[0].section_id == "view"
    assert rank(options, Intent(preferences=["cheap"]))[0].section_id == "cheap"


def test_chat_recommends_real_sections_within_budget(client):
    r = client.post(f"{API}/agent/chat", json={"message": "2 tickets for basketball in Chennai, budget ₹2,000, good view"})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["mode"] == "rules"
    assert 1 <= len(d["recommendations"]) <= 3
    sections = {s["id"] for s in client.get(f"{API}/venues/jn-indoor-stadium-chennai/layout").json()["sections"]}
    for rec in d["recommendations"]:
        assert rec["sectionId"] in sections
        assert rec["totalPaise"] <= 200000
        assert rec["totalPaise"] == rec["pricePaise"] * 2
    assert d["focusSectionId"] == d["recommendations"][0]["sectionId"]


def test_chat_asks_when_it_has_nothing_to_go_on(client):
    d = client.post(f"{API}/agent/chat", json={"message": "hello there"}).json()
    assert d["recommendations"] == [] and "city" in d["message"]


def test_chat_relaxes_city_and_says_so(client):
    d = client.post(f"{API}/agent/chat", json={"message": "football in Jaipur"}).json()
    assert d["understood"]["city"] == "Jaipur"
    assert "looked at all cities" in d["message"]
    assert d["recommendations"]


# ---- LLM path, with a fake model so tests never call Groq ----

class FakeLLM:
    def __init__(self, intent: Intent, reply: str):
        self.intent, self.reply = intent, reply

    def with_structured_output(self, schema):
        parent = self

        class Structured:
            async def ainvoke(self, prompt):
                return parent.intent
        return Structured()

    async def ainvoke(self, prompt):
        class Msg:
            content = self.reply
        return Msg()


def ask_with(client, monkeypatch, reply):
    fake = FakeLLM(Intent(category="indoor", city="Chennai", quantity=2, budget_paise=200000), reply)
    monkeypatch.setattr(agent_graph, "get_llm", lambda: fake)
    return client.post(f"{API}/agent/chat", json={"message": "anything"}).json()


def test_llm_reply_is_used_when_it_only_quotes_our_numbers(client, monkeypatch):
    d = ask_with(client, monkeypatch, "Go for Block D: ₹900 each, ₹1,800 in total. View scores are estimates.")
    assert d["mode"] == "llm"
    assert d["message"].startswith("Go for Block D")


def test_llm_reply_with_an_invented_price_is_replaced(client, monkeypatch):
    d = ask_with(client, monkeypatch, "Grab Block D for just ₹450 each!")
    assert "₹450" not in d["message"]
    assert d["message"].startswith("Best match:")  # the safe template instead


def test_rate_limit(client, monkeypatch):
    from app.api.v1 import agent as agent_api
    monkeypatch.setattr(agent_api.settings, "agent_requests_per_minute", 2)
    agent_api._recent.clear()
    codes = [client.post(f"{API}/agent/chat", json={"message": "hello"}).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
    agent_api._recent.clear()


def test_city_search_matches_partial_names(client):
    d = client.post(f"{API}/agent/chat", json={"message": "kabaddi in Delhi, best view"}).json()
    assert d["recommendations"] and all(r["city"] == "New Delhi" for r in d["recommendations"])
    assert d["recommendations"][0]["sectionName"].startswith("Mat-side")


def test_concert_recommends_the_standing_fan_pit_for_a_close_view(client):
    d = client.post(f"{API}/agent/chat", json={"message": "2 tickets for the concert in New Delhi, close to the stage"}).json()
    top = d["recommendations"][0]
    assert top["sectionName"] == "Fan pit (standing)" and "standing places left" in top["why"]
