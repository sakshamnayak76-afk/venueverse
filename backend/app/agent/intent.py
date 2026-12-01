"""What the user wants, as structured data. Filled by the LLM if configured, else by simple rules."""
import re

from pydantic import BaseModel, Field

CATEGORY_WORDS = {
    "cricket": ["cricket", "t20", "odi", "test match", "ipl"],
    "football": ["football", "soccer", "isl", "derby"],
    "concert": ["concert", "music", "gig", "show", "singer", "band", "live music"],
    "indoor": ["basketball", "kabaddi", "indoor", "boxing", "volleyball"],
}
PREFERENCE_WORDS = {
    "view": ["good view", "best view", "great view", "view", "close", "near the", "courtside", "front"],
    "cheap": ["cheap", "cheapest", "affordable", "lowest", "low price", "save money"],
    "together": ["together", "next to each other", "side by side", "family", "friends"],
}
NUMBER_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "pair": 2, "couple": 2}


class Intent(BaseModel):
    category: str | None = Field(None, description="cricket, football, concert or indoor")
    city: str | None = Field(None, description="City name, e.g. Kolkata")
    budget_paise: int | None = Field(None, description="Budget in paise (₹1 = 100 paise)")
    budget_is_per_seat: bool = Field(False, description="True if the budget is per ticket, not for the group")
    quantity: int = Field(1, ge=1, le=6, description="Number of seats, 1 to 6")
    preferences: list[str] = Field(default_factory=list, description="Any of: view, cheap, together")
    query: str | None = Field(None, description="Other words to search event titles, e.g. a team or artist")


def parse_rules(text: str, known_cities: list[str]) -> Intent:
    t = text.lower()
    category = next((c for c, words in CATEGORY_WORDS.items() if any(w in t for w in words)), None)
    # Longest match first, so "Navi Mumbai" beats "Mumbai". Search later matches partial names.
    city = next((c for c in sorted(known_cities, key=len, reverse=True) if c.lower() in t), None)

    budget = None
    m = re.search(r"(?:₹|rs\.?|inr|rupees?)\s*([\d,]+(?:\.\d+)?)\s*(k)?", t) or re.search(
        r"([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:₹|rs\.?|inr|rupees?)", t) or re.search(
        r"(?:under|below|within|budget(?: of| is)?|max(?:imum)?|upto|up to)\s*([\d,]+(?:\.\d+)?)\s*(k)?", t)
    if m:
        value = float(m.group(1).replace(",", "")) * (1000 if m.group(2) else 1)
        budget = round(value * 100)

    qty = 1
    q = re.search(r"\b(\d)\s*(?:tickets?|seats?|people|persons?|of us|adults?)\b", t) or re.search(
        r"\b(one|two|three|four|five|six|pair|couple)\b(?:\s+of)?\s*(?:tickets?|seats?|people|persons?|of us)?", t)
    if q:
        raw = q.group(1)
        qty = int(raw) if raw.isdigit() else NUMBER_WORDS[raw]
    qty = max(1, min(6, qty))

    prefs = [p for p, words in PREFERENCE_WORDS.items() if any(w in t for w in words)]
    return Intent(
        category=category, city=city, budget_paise=budget,
        budget_is_per_seat=bool(re.search(r"per (?:ticket|seat|person|head)|each", t)),
        quantity=qty, preferences=prefs,
    )
