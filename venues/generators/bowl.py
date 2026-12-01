"""Generate a seat layout for a bowl-shaped venue (indoor arena, cricket or football stadium).

The venue is a set of rings around the playing area. Each ring is a rounded rectangle
(a "superellipse"; power 2 = a true oval). Rows step up and outward; seats are placed every
SEAT_WIDTH metres along each row and turned to face the field.

Accuracy rule (blueprint 2A): seats are added row by row and generation stops before the total
would exceed the venue's VERIFIED capacity. Geometry that no source publishes (row depth, rise,
tier positions, block count) is a design assumption, so every layout is marked
source_type="derived" and the app shows "approximate layout".

Run:  python3 venues/generators/bowl.py            (writes all configured venues)
"""
from __future__ import annotations

import gzip
import json
import math
import string
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "backend" / "seed" / "layouts"  # loaded into the database by backend/scripts/seed.py

SEAT_WIDTH = 0.5    # metres per seat along a row (typical stadium seat)
AISLE_WIDTH = 1.2   # metres left empty at each section boundary
SAMPLES = 2400      # points used to measure each ring


@dataclass
class Tier:
    key: str             # matches an event price tier name, e.g. "Lower"
    level: int           # 0 = floor/courtside, 1 = lowest stand, 2, 3 ... upwards
    start_offset: float  # metres outward from the playing-area edge to the first row
    start_height: float  # metres above floor of the first row
    row_depth: float     # metres between rows
    row_rise: float      # metres each row rises
    max_rows: int
    sections: int        # number of blocks around the ring
    long_sides_only: bool = False          # floor seats only along the sidelines
    name_prefix: str = "Block"             # "Block A", or "Box 01" for corporate boxes
    seats_per_section: int | None = None   # cap, e.g. 25 for a corporate box
    premium: bool = False                  # drawn in the premium (orange) colour
    premium_arc: tuple[float, float, str] | None = None  # (centre°, half-width°, tier key), e.g. a pavilion end
    premium_cap: int | None = None         # total seats allowed across the premium arc (e.g. a 240-seat VIP box)
    arc: tuple[float, float] | None = None  # only place seats within (centre°, half-width°) of the ring


@dataclass
class StandingZone:
    """A general-admission area on the field (concerts). Sold by entry, not by seat."""

    name: str      # e.g. "Fan pit"
    tier: str      # matches an event price tier, e.g. "Fan pit"
    x0: float
    x1: float
    z0: float
    z1: float
    spacing: float = 0.75  # metres between standing spots (about 1.8 people per m²)


@dataclass
class VenueSpec:
    venue_id: str
    name: str
    capacity: int                 # verified capacity (never exceeded)
    capacity_source: str
    field_kind: str               # "basketball" | "cricket" (decides how the field is drawn)
    field_name: str
    field_length: float           # metres, x axis
    field_width: float            # metres, z axis
    field_source: str             # where the playing-area size comes from
    apron: float                  # flat run-off around the field, metres
    shape_power: float            # 2 = oval, higher = squarer corners
    tiers: list[Tier] = field(default_factory=list)
    focus: tuple[float, float] = (0.0, 0.0)  # what people look at: field centre, or the stage at a concert
    track: bool = False                      # draw an athletics track around the pitch
    standing: list[StandingZone] = field(default_factory=list)
    max_total: int | None = None             # published event capacity incl. standing (concerts), source below
    max_total_source: str | None = None


def ring_points(a: float, b: float, n: float) -> list[tuple[float, float]]:
    """Points around a superellipse |x/a|^n + |z/b|^n = 1."""
    pts = []
    for i in range(SAMPLES):
        t = 2 * math.pi * i / SAMPLES
        c, s = math.cos(t), math.sin(t)
        pts.append((a * math.copysign(abs(c) ** (2 / n), c), b * math.copysign(abs(s) ** (2 / n), s)))
    return pts


def inward_yaw(x: float, z: float, a: float, b: float, n: float) -> float:
    """Rotation (radians about y) that turns a seat to face the field."""
    gx = math.copysign(abs(x / a) ** (n - 1), x) / a
    gz = math.copysign(abs(z / b) ** (n - 1), z) / b
    # A seat faces -z in its own space. Rotating by atan2(gx, gz) about y turns
    # that forward direction to -(gx, gz): inward, towards the field.
    return math.atan2(gx, gz)


def row_label(i: int) -> str:
    letters = string.ascii_uppercase
    return letters[i] if i < 26 else letters[i // 26 - 1] + letters[i % 26]


def _angle_gap(a: float, b: float) -> float:
    d = abs(a - b) % 360
    return min(d, 360 - d)


def build(spec: VenueSpec) -> dict:
    half_l = spec.field_length / 2 + spec.apron
    half_w = spec.field_width / 2 + spec.apron
    n = spec.shape_power

    sections: list[dict] = []
    seats: list[list] = []
    rings: list[dict] = []
    total = 0
    full = False

    for tier in spec.tiers:
        first_index = len(sections)
        level_name = "Floor" if tier.level == 0 else f"Level {tier.level}"
        if tier.long_sides_only:
            for code, side in (("N", "North"), ("S", "South")):
                sections.append({"id": f"L{tier.level}-{code}", "name": f"{tier.key} {side}", "level": tier.level,
                                 "tier": tier.key, "premium": tier.premium, "standing": False, "seatCount": 0})
        else:
            width = 360 / tier.sections
            for k in range(tier.sections):
                centre = (k + 0.5) * width
                key, prefix, premium = tier.key, tier.name_prefix, tier.premium
                if tier.premium_arc and _angle_gap(centre, tier.premium_arc[0]) <= tier.premium_arc[1]:
                    key, prefix, premium = tier.premium_arc[2], f"{tier.premium_arc[2]} Block", True
                code = f"{k + 1:02d}" if tier.name_prefix == "Box" else row_label(k)
                name = f"{prefix} {code}" if tier.name_prefix == "Box" else f"{prefix} {code}, {level_name}"
                sections.append({"id": f"L{tier.level}-{code}", "name": name, "level": tier.level,
                                 "tier": key, "premium": premium, "standing": False, "seatCount": 0,
                                 "_arc": key != tier.key})

        for r in range(tier.max_rows):
            a = half_l + tier.start_offset + r * tier.row_depth
            b = half_w + tier.start_offset + r * tier.row_depth
            y = tier.start_height + r * tier.row_rise
            rings.append({"tier": tier.key, "level": tier.level, "a": round(a, 3), "b": round(b, 3),
                          "y": round(y, 3), "depth": tier.row_depth})

            row_seats = []
            dist_since = SEAT_WIDTH  # place the first seat immediately
            pts = ring_points(a, b, n)
            prev = pts[-1]
            for x, z in pts:
                dist_since += math.dist(prev, (x, z))
                prev = (x, z)
                if dist_since < SEAT_WIDTH:
                    continue
                dist_since = 0.0
                angle = math.atan2(z, x) % (2 * math.pi)
                if tier.long_sides_only:
                    if abs(x) > spec.field_length / 2:  # sidelines only
                        continue
                    sec = first_index + (0 if z > 0 else 1)
                else:
                    if tier.arc and _angle_gap(math.degrees(angle), tier.arc[0]) > tier.arc[1]:
                        continue
                    width = 2 * math.pi / tier.sections
                    k = int(angle // width)
                    edge = min(angle - k * width, (k + 1) * width - angle) * math.hypot(x, z)
                    if edge < AISLE_WIDTH / 2:  # leave an aisle at each block boundary
                        continue
                    sec = first_index + k
                row_seats.append((sec, x, z, inward_yaw(x, z, a, b, n)))

            if tier.seats_per_section:  # e.g. a 25-person corporate box
                kept, used = [], {}
                for s in row_seats:
                    if sections[s[0]]["seatCount"] + used.get(s[0], 0) < tier.seats_per_section:
                        used[s[0]] = used.get(s[0], 0) + 1
                        kept.append(s)
                row_seats = kept
            if tier.premium_cap:  # e.g. a 240-seat VIP box spread over the premium-arc blocks
                arc_secs = [i for i in range(first_index, len(sections)) if sections[i].get("_arc")]
                per = tier.premium_cap // max(1, len(arc_secs))
                kept, used = [], {}
                for s in row_seats:
                    if s[0] in arc_secs and sections[s[0]]["seatCount"] + used.get(s[0], 0) >= per:
                        continue
                    used[s[0]] = used.get(s[0], 0) + 1
                    kept.append(s)
                row_seats = kept

            if total + len(row_seats) > spec.capacity:
                full = True
                rings.pop()
                break
            numbering: dict[int, int] = {}
            for sec, x, z, yaw in row_seats:
                numbering[sec] = numbering.get(sec, 0) + 1
                sections[sec]["seatCount"] += 1
                seats.append([sec, row_label(r), numbering[sec], round(x, 2), round(y, 2), round(z, 2), round(yaw, 3)])
            total += len(row_seats)
        if full:
            break

    # Standing zones (concerts): a grid of spots, each one an entry ticket. They face the stage.
    for z in spec.standing:
        idx = len(sections)
        sections.append({"id": f"GA-{z.name.upper().replace(' ', '-')}", "name": f"{z.name} (standing)", "level": 0,
                         "tier": z.tier, "premium": False, "standing": True, "seatCount": 0})
        spots = []
        x = z.x0 + z.spacing / 2
        while x < z.x1:
            zz = z.z0 + z.spacing / 2
            while zz < z.z1:
                spots.append((x, zz))
                zz += z.spacing
            x += z.spacing
        limit = (spec.max_total or spec.capacity) - total
        spots = spots[: max(0, limit)]
        yaw = math.pi / 2  # a spot 'faces' -x: the stage end
        for num, (x, zz) in enumerate(spots, start=1):
            seats.append([idx, "GA", num, round(x, 2), 0.0, round(zz, 2), round(yaw, 3)])
        sections[idx]["seatCount"] = len(spots)
        total += len(spots)

    # Camera preset per section: behind and above the block, looking at the field.
    sums: dict[int, list[float]] = {}
    for s in seats:
        acc = sums.setdefault(s[0], [0.0, 0.0, 0.0, 0])
        acc[0] += s[3]; acc[1] += s[4]; acc[2] += s[5]; acc[3] += 1  # noqa: E702
    for i, sec in enumerate(sections):
        if i not in sums:
            continue
        cx, cy, cz, count = sums[i]
        cx, cy, cz = cx / count, cy / count, cz / count
        d = math.hypot(cx, cz) or 1
        back = 10 if spec.field_kind in ("basketball", "kabaddi") else 18
        sec["center"] = [round(cx, 2), round(cy, 2), round(cz, 2)]
        if sec.get("standing"):  # look over the crowd towards the stage
            sec["camera"] = {"position": [round(cx + 25, 2), 14.0, round(cz, 2)],
                             "target": [round(spec.focus[0], 2), 3.0, round(spec.focus[1], 2)]}
        else:
            sec["camera"] = {
                "position": [round(cx + cx / d * back, 2), round(cy + back * 0.9, 2), round(cz + cz / d * back, 2)],
                "target": [round(cx * 0.25, 2), 0, round(cz * 0.25, 2)],
            }
    for sec in sections:
        sec.pop("_arc", None)

    return {
        "venueId": spec.venue_id,
        "name": spec.name,
        "sourceType": "derived",
        "capacity": spec.capacity,
        "capacitySource": spec.capacity_source,
        "seatTotal": total,
        "field": {"kind": spec.field_kind, "name": spec.field_name, "length": spec.field_length,
                  "width": spec.field_width, "apron": spec.apron, "source": spec.field_source,
                  "focus": list(spec.focus), "track": spec.track},
        "maxTotal": spec.max_total,
        "maxTotalSource": spec.max_total_source,
        "shapePower": n,
        "rings": rings,
        "sections": sections,
        "seatFields": ["section", "row", "number", "x", "y", "z", "yaw"],
        "seats": seats,
        "notes": (
            "Approximate layout. Capacity and playing-area size come from the cited sources; "
            "row depth, rise, tier positions and block count are design assumptions."
        ),
    }


SPECS = [
    VenueSpec(
        venue_id="jn-indoor-stadium-chennai",
        name="Jawaharlal Nehru Indoor Stadium, Chennai",
        capacity=8000,
        capacity_source="https://en.wikipedia.org/wiki/Jawaharlal_Nehru_Stadium,_Chennai",
        field_kind="basketball",
        field_name="Basketball court",
        field_length=28.0,
        field_width=15.0,
        field_source="FIBA standard court size (the venue does not publish its own)",
        apron=2.0,
        shape_power=3.2,
        tiers=[
            Tier("Courtside", 0, 0.8, 0.0, 0.9, 0.0, 2, 2, long_sides_only=True, premium=True),
            Tier("Lower", 1, 4.5, 1.2, 0.85, 0.42, 16, 16),
            Tier("Upper", 2, 22.0, 9.5, 0.85, 0.55, 20, 16),
        ],
    ),
    VenueSpec(
        venue_id="narendra-modi-stadium",
        name="Narendra Modi Stadium, Ahmedabad",
        capacity=132000,
        capacity_source="https://en.wikipedia.org/wiki/Narendra_Modi_Stadium",
        field_kind="cricket",
        field_name="Cricket ground",
        field_length=160.0,
        field_width=140.0,
        field_source="Published ground size: 160 m × 140 m oval (Wikipedia)",
        apron=6.0,
        shape_power=2.0,
        tiers=[
            # Lower stand, with a premium pavilion arc at one end (the stadium's pavilion has 3 tiers;
            # here it is modelled as premium blocks in the lower stand).
            Tier("Lower tier", 1, 4.0, 1.5, 0.8, 0.4, 45, 24, premium_arc=(180.0, 20.0, "Pavilion")),
            # 76 corporate boxes that each hold 25 people (published figures).
            Tier("Corporate box", 2, 43.0, 22.5, 1.0, 0.5, 2, 76, name_prefix="Box", seats_per_section=25,
                 premium=True),
            Tier("Upper tier", 3, 48.0, 27.5, 0.85, 0.55, 90, 32),
        ],
    ),
    VenueSpec(
        venue_id="salt-lake-stadium",
        name="Salt Lake Stadium (VYBK), Kolkata",
        capacity=68000,
        capacity_source="https://en.wikipedia.org/wiki/Salt_Lake_Stadium",
        field_kind="football",
        field_name="Football pitch",
        field_length=105.0,
        field_width=70.0,
        field_source="Published main arena: 105 m × 70 m (Wikipedia)",
        apron=14.0,
        shape_power=2.4,
        tiers=[
            # Three tiers of galleries; a 240-seat VIP box on the second tier (published figures).
            Tier("Gallery", 1, 3.0, 1.2, 0.8, 0.4, 30, 24),
            Tier("Upper tier", 2, 31.0, 16.0, 0.85, 0.5, 26, 24, premium_arc=(90.0, 10.0, "VIP box"),
                 premium_cap=240),
            Tier("Upper tier", 3, 57.0, 33.0, 0.85, 0.55, 60, 28),
        ],
    ),
    VenueSpec(
        venue_id="fatorda-stadium",
        name="Fatorda Stadium, Margao",
        capacity=19000,
        capacity_source="https://en.wikipedia.org/wiki/Fatorda_Stadium",
        field_kind="football",
        field_name="Football pitch",
        field_length=105.0,
        field_width=68.0,
        field_source="Published pitch: 105 m × 68 m (Wikipedia)",
        apron=8.0,
        shape_power=3.0,
        tiers=[
            # Two levels of seating (published); the central sideline blocks are the premium seats.
            Tier("General", 1, 2.0, 1.0, 0.8, 0.4, 22, 16, premium_arc=(90.0, 25.0, "Premium")),
            Tier("General", 2, 23.0, 12.0, 0.85, 0.5, 30, 16),
        ],
    ),
    VenueSpec(
        venue_id="jln-stadium-kochi",
        name="Jawaharlal Nehru Stadium (Kaloor), Kochi",
        capacity=50000,
        capacity_source="https://en.wikipedia.org/wiki/Jawaharlal_Nehru_Stadium,_Kochi",
        field_kind="football",
        field_name="Football pitch",
        field_length=105.0,
        field_width=68.0,
        field_source="FIFA recommended pitch size (the venue does not publish its own)",
        apron=24.0,  # the stadium is built around a cricket oval
        shape_power=2.0,
        tiers=[
            Tier("Chair", 1, 3.0, 1.2, 0.8, 0.4, 30, 24, premium_arc=(90.0, 12.0, "VIP")),
            Tier("Gallery", 2, 30.0, 15.0, 0.85, 0.55, 60, 28),
        ],
    ),
    VenueSpec(
        venue_id="indira-gandhi-arena",
        name="Indira Gandhi Arena, New Delhi",
        capacity=14348,
        capacity_source="https://en.wikipedia.org/wiki/Indira_Gandhi_Arena",
        field_kind="kabaddi",
        field_name="Kabaddi court",
        field_length=13.0,
        field_width=10.0,
        field_source="Standard men's kabaddi court, 13 m × 10 m (rules; the venue does not publish its own)",
        apron=4.0,
        shape_power=3.0,
        tiers=[
            Tier("Mat-side", 0, 0.8, 0.0, 0.9, 0.0, 2, 2, long_sides_only=True, premium=True),
            Tier("Lower ring", 1, 4.5, 1.2, 0.85, 0.42, 20, 16),
            Tier("Upper ring", 2, 25.0, 11.0, 0.85, 0.55, 30, 20),
        ],
    ),
    VenueSpec(
        venue_id="jln-stadium-delhi",
        name="Jawaharlal Nehru Stadium, New Delhi",
        capacity=60254,
        capacity_source="https://en.wikipedia.org/wiki/Jawaharlal_Nehru_Stadium,_Delhi",
        field_kind="concert",
        field_name="Pitch with concert stage",
        field_length=106.0,
        field_width=68.0,
        field_source="Published pitch: 106 m × 68 m, with a 10-lane athletics track (Wikipedia)",
        apron=18.0,
        shape_power=2.6,
        track=True,
        focus=(-45.0, 0.0),  # the stage, at the west end of the pitch
        tiers=[
            Tier("Stands", 1, 3.0, 1.2, 0.8, 0.4, 35, 24),
            Tier("Stands", 2, 35.0, 18.0, 0.85, 0.55, 60, 28),
        ],
        # Standing areas are set per show by the organiser. These sizes are a DEMO configuration,
        # kept within the published concert capacity of up to 100,000.
        standing=[
            StandingZone("Fan pit", "Fan pit", -36.0, -20.0, -15.0, 15.0),
            StandingZone("Field standing", "Field standing", -18.0, 40.0, -30.0, 30.0),
        ],
        max_total=100000,
        max_total_source="Venue can host concerts with up to 100,000 spectators (Wikipedia)",
    ),
]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for spec in SPECS:
        layout = build(spec)
        path = OUT_DIR / f"{spec.venue_id}.layout.json.gz"  # gzipped: stadium layouts are several MB
        path.write_bytes(gzip.compress(json.dumps(layout, separators=(",", ":")).encode(), mtime=0))
        tiers: dict[str, int] = {}
        for s in layout["sections"]:
            tiers[s["tier"]] = tiers.get(s["tier"], 0) + s["seatCount"]
        seated = sum(s["seatCount"] for s in layout["sections"] if not s["standing"])
        print(f"{spec.venue_id}: {seated:,} seats (capacity {spec.capacity:,}) + "
              f"{layout['seatTotal'] - seated:,} standing, "
              f"{len(layout['sections'])} sections, {tiers} -> {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
