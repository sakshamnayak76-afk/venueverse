"""API response shapes. Field names are camelCase in JSON to suit the React frontend."""
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class Out(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class CategoryOut(Out):
    slug: str
    name: str
    tagline: str


class VenueOut(Out):
    id: str
    name: str
    city: str
    state: str
    kind: str
    capacity: int
    capacity_note: str | None
    playing_area: str | None
    ends: list[str] | None
    hospitality: str | None
    operator: str
    source_url: str
    source_type: str
    checked_at: date
    has_layout: bool  # true when the venue has a 3D seat layout


class TierOut(Out):
    name: str
    price_paise: int


class EventSummaryOut(Out):
    id: str
    title: str
    category: str
    venue_id: str
    venue_name: str
    city: str
    starts_at: datetime
    from_price_paise: int
    source_type: str


class EventOut(EventSummaryOut):
    description: str
    source_url: str | None
    tiers: list[TierOut]
    venue: VenueOut


class AvailabilityOut(Out):
    event_id: str
    total: int
    available: int
    booked: list[int]  # seat positions (layout index) that are not available
