"""The AI ticket agent as a LangGraph workflow.

    parse -> (missing info?) -> ask
          -> search events -> gather sections -> rank -> (nothing fits?) -> relax once -> search ...
          -> explain -> done

Rule: the LLM may only (1) turn the message into an Intent and (2) word the explanation.
Events, prices, availability and the ranking come from the database tools and plain code.
A grounding check rejects any explanation that mentions a rupee amount we didn't give it.
"""
import json
import re
from typing import Any, TypedDict

from langgraph.graph import END, StateGraph
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent import ranking, tools
from app.agent.intent import Intent, parse_rules
from app.agent.llm import get_llm
from app.models import Venue


class State(TypedDict, total=False):
    message: str
    event_id: str | None
    asked: Intent  # what the person asked for (before any relaxing)
    intent: Intent  # what we searched with
    used_llm: bool
    question: str | None
    events: list[tools.EventHit]
    options: list[tools.Option]
    picks: list[tools.Option]
    relaxed: list[str]
    reply: str


def rupees(paise: int) -> str:
    r = paise / 100
    return f"₹{r:,.0f}" if paise % 100 == 0 else f"₹{r:,.2f}"


def build_graph(db: AsyncSession):
    llm = get_llm()

    async def parse(state: State) -> State:
        cities = list((await db.scalars(select(Venue.city).distinct())).all())
        intent, used = None, False
        if llm is not None:
            try:
                prompt = (
                    "Extract the ticket request as structured data. Cities we cover: " + ", ".join(sorted(cities))
                    + ". Convert rupees to paise (₹1 = 100 paise). quantity defaults to 1. "
                    "preferences may include view, cheap, together.\n\nRequest: " + state["message"]
                )
                intent = await llm.with_structured_output(Intent).ainvoke(prompt)
                used = True
            except Exception:  # noqa: BLE001 - any LLM failure falls back to rules
                intent = None
        intent = intent or parse_rules(state["message"], cities)
        return {"asked": intent, "intent": intent, "used_llm": used, "relaxed": []}

    def route_after_parse(state: State) -> str:
        i = state["intent"]
        if state.get("event_id") or i.category or i.city or i.query:
            return "search"
        return "ask"

    async def ask(state: State) -> State:
        return {"question": "Which sport or show are you after, and in which city? A budget and number of seats help too.",
                "picks": [], "events": []}

    async def search(state: State) -> State:
        i = state["intent"]
        return {"events": await tools.search_events(db, i.category, i.city, i.query, state.get("event_id"))}

    async def gather(state: State) -> State:
        options = []
        for hit in state["events"]:
            options += await tools.options_for(db, hit)
        return {"options": options}

    async def rank_node(state: State) -> State:
        return {"picks": ranking.rank(state["options"], state["intent"])}

    def route_after_rank(state: State) -> str:
        if state["picks"] or len(state["relaxed"]) >= 1:
            return "explain"
        return "relax"

    async def relax(state: State) -> State:
        """Nothing fit: loosen ONE constraint and try again, and say so in the reply."""
        i = state["intent"].model_copy()
        if not state["events"] and i.city:
            i.city, note = None, "no matching events in that city, so I looked at all cities"
        elif i.budget_paise is not None:
            i.budget_paise, note = None, "nothing fits the budget, so these are the closest options above it"
        else:
            i.preferences, note = [], "I dropped the seating preference to find something"
        return {"intent": i, "relaxed": [*state["relaxed"], note]}

    async def explain(state: State) -> State:
        picks, i = state["picks"], state["intent"]
        if not picks:
            return {"reply": "I couldn't find seats that match. Try another date, city or budget."}
        template = template_reply(picks, i, state["relaxed"])
        if llm is None:
            return {"reply": template}
        facts = [pick_facts(p, i) for p in picks]
        prompt = (
            "You are VenueVerse's seat assistant. Write 2-4 short sentences recommending these options in order. "
            "Use ONLY these facts; do not add prices, dates or claims that are not listed. Mention that view scores "
            "are estimates. Prices exclude GST and booking fee.\n"
            f"Request: {state['message']}\nNotes: {state['relaxed']}\nOptions: {json.dumps(facts, ensure_ascii=False)}"
        )
        try:
            text = (await llm.ainvoke(prompt)).content.strip()
        except Exception:  # noqa: BLE001
            return {"reply": template}
        return {"reply": text if grounded(text, facts, i) else template}

    g = StateGraph(State)
    for name, fn in [("parse", parse), ("ask", ask), ("search", search), ("gather", gather),
                     ("rank", rank_node), ("relax", relax), ("explain", explain)]:
        g.add_node(name, fn)
    g.set_entry_point("parse")
    g.add_conditional_edges("parse", route_after_parse, {"search": "search", "ask": "ask"})
    g.add_edge("ask", END)
    g.add_edge("search", "gather")
    g.add_edge("gather", "rank")
    g.add_conditional_edges("rank", route_after_rank, {"explain": "explain", "relax": "relax"})
    g.add_edge("relax", "search")
    g.add_edge("explain", END)
    return g.compile()


def pick_facts(p: tools.Option, i: Intent) -> dict[str, Any]:
    return {
        "event": p.event.title, "venue": f"{p.event.venue_name}, {p.event.city}",
        "where": p.section_name or p.tier, "tier": p.tier, "price_each": rupees(p.price_paise),
        "total": rupees(ranking.total_for(p, i)), "seats_together": p.best_block,
        "best_row": p.best_row, "view_score_estimate": p.view_score, "notes": p.notes,
    }


def why(p: tools.Option, i: Intent) -> str:
    parts = [f"{rupees(p.price_paise)} each, {rupees(ranking.total_for(p, i))} for {i.quantity}"]
    if i.budget_paise is not None and not i.budget_is_per_seat:
        left = i.budget_paise - ranking.total_for(p, i)
        if left >= 0:
            parts.append(f"{rupees(left)} under budget")
    if p.best_block and p.best_row:
        parts.append(f"{p.best_block} seats together in Row {p.best_row}")
    elif p.best_block:
        parts.append(f"{p.best_block:,} standing places left")
    if p.view_score is not None:
        parts.append(f"view {p.view_score}/100 (estimate)")
    return "; ".join(parts)


def template_reply(picks: list[tools.Option], i: Intent, relaxed: list[str]) -> str:
    first = picks[0]
    where = first.section_name or f"the {first.tier} tier"
    text = f"Best match: {where} for {first.event.title} at {first.event.venue_name} ({why(first, i)})."
    if len(picks) > 1:
        def label(p: tools.Option) -> str:
            name = p.section_name or p.tier
            return name if p.event.id == first.event.id else f"{name} at {p.event.title}"

        text += " Also worth a look: " + "; ".join(f"{label(p)} ({rupees(p.price_paise)} each)" for p in picks[1:]) + "."
    if relaxed:
        text = "Note: " + "; ".join(relaxed) + ". " + text
    return text + " Prices exclude GST and booking fee."


RUPEE = re.compile(r"₹\s?[\d,]+(?:\.\d+)?")


def grounded(text: str, facts: list[dict], i: Intent) -> bool:
    """Every rupee amount in the LLM's text must be one we supplied."""
    allowed = {f[k].replace(" ", "") for f in facts for k in ("price_each", "total")}
    if i.budget_paise is not None:
        allowed.add(rupees(i.budget_paise))
    return all(m.replace(" ", "") in allowed for m in RUPEE.findall(text))
