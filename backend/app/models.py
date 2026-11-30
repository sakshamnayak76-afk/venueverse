"""Database tables. See blueprint section 5 for the full design.

Key idea: venues, sections and seats are set up once per venue. Each event gets its own
EventSeat row per seat, holding that seat's status for that event. That one table lets
cricket, football, concerts and indoor events share the same booking code.
"""
import uuid
from datetime import UTC, date, datetime

from sqlalchemy import (
    JSON,
    BigInteger,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Category(Base):
    __tablename__ = "categories"
    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # slug, e.g. "cricket"
    name: Mapped[str] = mapped_column(String(64))
    tagline: Mapped[str] = mapped_column(String(160))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class Venue(Base):
    __tablename__ = "venues"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)  # slug
    name: Mapped[str] = mapped_column(String(160))
    city: Mapped[str] = mapped_column(String(64), index=True)
    state: Mapped[str] = mapped_column(String(64))
    kind: Mapped[str] = mapped_column(String(16))  # cricket | football | multi | indoor
    capacity: Mapped[int] = mapped_column(Integer)
    capacity_note: Mapped[str | None] = mapped_column(Text)
    playing_area: Mapped[str | None] = mapped_column(Text)
    ends: Mapped[list[str] | None] = mapped_column(JSON)
    hospitality: Mapped[str | None] = mapped_column(Text)
    operator: Mapped[str] = mapped_column(String(160))
    # Accuracy rule (blueprint 2A): every venue fact carries its source and check date.
    source_url: Mapped[str] = mapped_column(Text)
    source_type: Mapped[str] = mapped_column(String(16), default="verified")
    checked_at: Mapped[date] = mapped_column(Date)
    # 3D layout (null until a layout is generated for this venue)
    layout: Mapped[dict | None] = mapped_column(JSON)  # field, shapePower, rings, notes, sourceType

    sections: Mapped[list["Section"]] = relationship(back_populates="venue", order_by="Section.sort_index")


class Section(Base):
    __tablename__ = "sections"
    __table_args__ = (UniqueConstraint("venue_id", "code"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    venue_id: Mapped[str] = mapped_column(ForeignKey("venues.id", ondelete="CASCADE"), index=True)
    code: Mapped[str] = mapped_column(String(32))  # e.g. "L1-E"
    name: Mapped[str] = mapped_column(String(120))  # e.g. "Block E, Level 1"
    level: Mapped[int] = mapped_column(Integer)
    tier: Mapped[str] = mapped_column(String(64))  # matches TicketPricing.tier
    seat_count: Mapped[int] = mapped_column(Integer)
    center: Mapped[list[float] | None] = mapped_column(JSON)
    camera: Mapped[dict | None] = mapped_column(JSON)
    sort_index: Mapped[int] = mapped_column(Integer)

    venue: Mapped[Venue] = relationship(back_populates="sections")


class Seat(Base):
    __tablename__ = "seats"
    __table_args__ = (UniqueConstraint("section_id", "row_label", "number"), UniqueConstraint("venue_id", "seq"))
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    venue_id: Mapped[str] = mapped_column(ForeignKey("venues.id", ondelete="CASCADE"), index=True)
    section_id: Mapped[int] = mapped_column(ForeignKey("sections.id", ondelete="CASCADE"), index=True)
    seq: Mapped[int] = mapped_column(Integer)  # position in the venue's layout (the 3D instance index)
    row_label: Mapped[str] = mapped_column(String(4))
    number: Mapped[int] = mapped_column(Integer)
    x: Mapped[float] = mapped_column(Float)
    y: Mapped[float] = mapped_column(Float)
    z: Mapped[float] = mapped_column(Float)
    yaw: Mapped[float] = mapped_column(Float)


class Event(Base):
    __tablename__ = "events"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    category_id: Mapped[str] = mapped_column(ForeignKey("categories.id"), index=True)
    venue_id: Mapped[str] = mapped_column(ForeignKey("venues.id"), index=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    description: Mapped[str] = mapped_column(Text)
    # "demo" = invented for the portfolio; "listing" = copied from a real, dated listing.
    source_type: Mapped[str] = mapped_column(String(16), default="demo")
    source_url: Mapped[str | None] = mapped_column(Text)

    venue: Mapped[Venue] = relationship()
    category: Mapped[Category] = relationship()
    tiers: Mapped[list["TicketPricing"]] = relationship(order_by="TicketPricing.sort_order", cascade="all, delete-orphan")


class TicketPricing(Base):
    __tablename__ = "ticket_pricing"
    __table_args__ = (UniqueConstraint("event_id", "tier"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id", ondelete="CASCADE"), index=True)
    tier: Mapped[str] = mapped_column(String(64))
    price_paise: Mapped[int] = mapped_column(Integer)  # money is always whole paise, never floats
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(UTC)


class User(Base):
    """A signed-in person. In development, created by /auth/dev-login; later by Supabase Auth."""

    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(16), default="user")  # user | admin
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Reservation(Base):
    """A temporary hold on some seats for one event. Expires after HOLD_MINUTES."""

    __tablename__ = "reservations"
    __table_args__ = (Index("ix_reservations_user_event_status", "user_id", "event_id", "status"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id", ondelete="CASCADE"))
    status: Mapped[str] = mapped_column(String(16), default="active")  # active | released | expired | converted
    total_paise: Mapped[int] = mapped_column(Integer)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class EventSeat(Base):
    """One row per seat per event: the seat's status for that event."""

    __tablename__ = "event_seats"
    __table_args__ = (
        UniqueConstraint("event_id", "seat_id"),
        Index("ix_event_seats_event_status", "event_id", "status"),
    )
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("events.id", ondelete="CASCADE"))
    seat_id: Mapped[int] = mapped_column(ForeignKey("seats.id", ondelete="CASCADE"))
    status: Mapped[str] = mapped_column(String(16), default="available")  # available | held | booked | blocked
    reservation_id: Mapped[str | None] = mapped_column(ForeignKey("reservations.id", ondelete="SET NULL"), index=True)
    version: Mapped[int] = mapped_column(Integer, default=0)  # bumps on every change
