"""Plain, testable ranking. No AI here: the same inputs always give the same picks."""
from app.agent.intent import Intent
from app.agent.tools import Option


def total_for(o: Option, intent: Intent) -> int:
    return o.price_paise * intent.quantity


def fits(o: Option, intent: Intent) -> bool:
    if o.seats_left is not None and o.seats_left < intent.quantity:
        return False
    wants_together = "together" in intent.preferences or intent.quantity > 1
    if wants_together and o.best_block is not None and o.best_block < intent.quantity:
        return False
    if intent.budget_paise is not None:
        limit = intent.budget_paise * (intent.quantity if intent.budget_is_per_seat else 1)
        if total_for(o, intent) > limit:
            return False
    return True


def score(o: Option, intent: Intent, max_price: int) -> float:
    price_score = 100 * (1 - o.price_paise / max_price) if max_price else 0
    if o.view_score is None:
        return price_score
    if "cheap" in intent.preferences and "view" not in intent.preferences:
        w_view = 0.3
    elif "view" in intent.preferences and "cheap" not in intent.preferences:
        w_view = 0.9  # an explicit "good view" request should clearly beat price
    else:
        w_view = 0.5
    return w_view * o.view_score + (1 - w_view) * price_score


def rank(options: list[Option], intent: Intent, limit: int = 3) -> list[Option]:
    ok = [o for o in options if fits(o, intent)]
    if not ok:
        return []
    max_price = max(o.price_paise for o in options) or 1
    ok.sort(key=lambda o: (-score(o, intent, max_price), o.price_paise))
    picks, seen = [], set()
    for o in ok:  # at most one pick per (event, tier) so the three picks differ
        key = (o.event.id, o.tier if o.section_id is None else o.section_id)
        if key not in seen:
            seen.add(key)
            picks.append(o)
        if len(picks) == limit:
            break
    return picks
