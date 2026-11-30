"""Generate a seat layout for a bowl-shaped venue (indoor arena, stadium).

The venue is a set of rings around the playing area. Each ring is a rounded
rectangle (a "superellipse"), which fits arenas and most Indian stadiums well.
Rows step up and outward; seats are placed every SEAT_WIDTH metres along each row
and turned to face the playing area.

Accuracy rule (blueprint 2A): seats are added row by row and generation stops
before the total would exceed the venue's VERIFIED capacity. Geometry that no
source publishes (row depth, rise, tier gaps) is a design assumption, so every
layout is marked source_type="derived" and the app shows "approximate layout".

Run:  python3 venues/generators/bowl.py            (writes all configured venues)
"""
from __future__ import annotations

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
    key: str            # matches an event price tier name, e.g. "Lower"
    level: int          # 0 = courtside/floor, 1 = lower, 2 = upper
    start_offset: float  # metres outward from the playing-area edge to the first row
    start_height: float  # metres above floor of the first row
    row_depth: float    # metres between rows
    row_rise: float     # metres each row rises
    max_rows: int
    sections: int       # number of blocks around the ring
    long_sides_only: bool = False  # floor seats only along the sidelines


@dataclass
class VenueSpec:
    venue_id: str
    name: str
    capacity: int                 # verified capacity (never exceeded)
    capacity_source: str
    field_name: str               # "court", "pitch", "ground"
    field_length: float           # metres, x axis
    field_width: float            # metres, z axis
    field_source: str             # where the playing-area size comes from
    apron: float                  # flat run-off around the field, metres
    shape_power: float            # 2 = ellipse, higher = squarer corners
    tiers: list[Tier] = field(default_factory=list)


def ring_points(a: float, b: float, n: float) -> list[tuple[float, float]]:
    """Points around a superellipse |x/a|^n + |z/b|^n = 1."""
    pts = []
    for i in range(SAMPLES):
        t = 2 * math.pi * i / SAMPLES
        c, s = math.cos(t), math.sin(t)
        x = a * math.copysign(abs(c) ** (2 / n), c)
        z = b * math.copysign(abs(s) ** (2 / n), s)
        pts.append((x, z))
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
        # One section per angular block of this tier.
        first_index = len(sections)
        if tier.long_sides_only:
            names = [("N", "North sideline"), ("S", "South sideline")]
        else:
            names = [(string.ascii_uppercase[k], f"Block {string.ascii_uppercase[k]}") for k in range(tier.sections)]
        for code, label in names:
            level_name = "Floor" if tier.level == 0 else f"Level {tier.level}"
            sections.append({
                "id": f"L{tier.level}-{code}",
                "name": f"{label}, {level_name}" if tier.level else f"Courtside {label.split()[0]}",
                "level": tier.level,
                "tier": tier.key,
                "seatCount": 0,
            })

        for r in range(tier.max_rows):
            a = half_l + tier.start_offset + r * tier.row_depth
            b = half_w + tier.start_offset + r * tier.row_depth
            y = tier.start_height + r * tier.row_rise
            rings.append({"tier": tier.key, "a": round(a, 3), "b": round(b, 3), "y": round(y, 3), "depth": tier.row_depth})

            pts = ring_points(a, b, n)
            # Walk the ring and drop a seat every SEAT_WIDTH metres.
            row_seats = []
            dist_since = SEAT_WIDTH  # place the first seat immediately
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
                    width = 2 * math.pi / tier.sections
                    k = int(angle // width)
                    # Leave an aisle at each block boundary.
                    edge = min(angle - k * width, (k + 1) * width - angle) * math.hypot(x, z)
                    if edge < AISLE_WIDTH / 2:
                        continue
                    sec = first_index + k
                row_seats.append((sec, x, z, inward_yaw(x, z, a, b, n)))

            if total + len(row_seats) > spec.capacity:
                full = True
                rings.pop()
                break
            label = row_label(r)
            numbering: dict[int, int] = {}
            for sec, x, z, yaw in row_seats:
                numbering[sec] = numbering.get(sec, 0) + 1
                sections[sec]["seatCount"] += 1
                seats.append([sec, label, numbering[sec], round(x, 2), round(y, 2), round(z, 2), round(yaw, 3)])
            total += len(row_seats)
        if full:
            break

    # Camera preset per section: behind and above the block, looking at the field.
    for i, sec in enumerate(sections):
        mine = [s for s in seats if s[0] == i]
        if not mine:
            continue
        cx = sum(s[3] for s in mine) / len(mine)
        cy = sum(s[4] for s in mine) / len(mine)
        cz = sum(s[5] for s in mine) / len(mine)
        d = math.hypot(cx, cz) or 1
        sec["center"] = [round(cx, 2), round(cy, 2), round(cz, 2)]
        sec["camera"] = {
            "position": [round(cx + cx / d * 10, 2), round(cy + 9, 2), round(cz + cz / d * 10, 2)],
            "target": [round(cx * 0.25, 2), 0, round(cz * 0.25, 2)],
        }

    return {
        "venueId": spec.venue_id,
        "name": spec.name,
        "sourceType": "derived",
        "capacity": spec.capacity,
        "capacitySource": spec.capacity_source,
        "seatTotal": total,
        "field": {
            "name": spec.field_name,
            "length": spec.field_length,
            "width": spec.field_width,
            "apron": spec.apron,
            "source": spec.field_source,
        },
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
        field_name="Basketball court",
        field_length=28.0,
        field_width=15.0,
        field_source="FIBA standard court size (the venue does not publish its own)",
        apron=2.0,
        shape_power=3.2,
        tiers=[
            Tier("Courtside", 0, 0.8, 0.0, 0.9, 0.0, 2, 2, long_sides_only=True),
            Tier("Lower", 1, 4.5, 1.2, 0.85, 0.42, 16, 16),
            Tier("Upper", 2, 22.0, 9.5, 0.85, 0.55, 20, 16),
        ],
    ),
]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for spec in SPECS:
        layout = build(spec)
        path = OUT_DIR / f"{spec.venue_id}.layout.json"
        path.write_text(json.dumps(layout, separators=(",", ":")))
        print(f"{spec.venue_id}: {layout['seatTotal']:,} seats (capacity {spec.capacity:,}), "
              f"{len(layout['sections'])} sections -> {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
