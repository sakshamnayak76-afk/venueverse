"""POST /agent/chat: ask the seat assistant. Public, but rate-limited per IP."""
import time
from collections import defaultdict, deque
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.graph import build_graph, why
from app.agent.ranking import total_for
from app.core.config import settings
from app.db import get_session
from app.schemas import Out

router = APIRouter(prefix="/agent", tags=["ai agent"])
DB = Annotated[AsyncSession, Depends(get_session)]
_recent: dict[str, deque[float]] = defaultdict(deque)


class ChatIn(Out):
    message: str = Field(min_length=2, max_length=500)
    event_id: str | None = Field(None, description="Set when asking from an event page")


class Recommendation(Out):
    event_id: str
    event_title: str
    venue_name: str
    city: str
    starts_at: str
    tier: str
    section_id: str | None
    section_name: str | None
    price_paise: int
    total_paise: int
    quantity: int
    seats_left: int | None
    view_score: int | None
    why: str


class ChatOut(Out):
    message: str
    recommendations: list[Recommendation]
    focus_section_id: str | None = None
    understood: dict
    mode: str  # "llm" or "rules"


def _rate_limit(ip: str) -> None:
    now, q = time.monotonic(), _recent[ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= settings.agent_requests_per_minute:
        raise HTTPException(429, "Too many questions. Please wait a minute.")
    q.append(now)


@router.post("/chat", response_model=ChatOut)
async def chat(body: ChatIn, request: Request, db: DB):
    _rate_limit(request.client.host if request.client else "unknown")
    state = await build_graph(db).ainvoke({"message": body.message, "event_id": body.event_id})
    intent, picks = state["intent"], state.get("picks", [])
    recs = [
        Recommendation(
            event_id=p.event.id, event_title=p.event.title, venue_name=p.event.venue_name, city=p.event.city,
            starts_at=p.event.starts_at, tier=p.tier, section_id=p.section_id, section_name=p.section_name,
            price_paise=p.price_paise, total_paise=total_for(p, intent), quantity=intent.quantity,
            seats_left=p.seats_left, view_score=p.view_score, why=why(p, intent),
        )
        for p in picks
    ]
    return ChatOut(
        message=state.get("question") or state.get("reply", ""),
        recommendations=recs,
        focus_section_id=next((r.section_id for r in recs if r.section_id), None),
        understood=state["asked"].model_dump(exclude_none=True),
        mode="llm" if state.get("used_llm") else "rules",
    )
