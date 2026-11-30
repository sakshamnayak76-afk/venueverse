"""Price breakdown shown before payment: tickets, GST, booking fee, GST on the fee.

TAX RULES ARE DEMO SETTINGS, NOT TAX ADVICE. They follow the sources noted in the project
blueprint (section 2C); a chartered accountant should confirm them before real use.
- Sports events (not IPL): 0% GST on tickets up to ₹500, 18% above (tax-advisor source).
  (IPL is a "premium" sports event at 40%; none of our demo events are IPL matches.)
- Concerts / entertainment: 18%.
- Booking fee: a flat demo fee per ticket, with 18% GST on the fee.
All money is integer paise; GST is rounded per ticket to the nearest paisa.
"""
from collections.abc import Iterable

SPORTS = {"cricket", "football", "indoor"}
SPORTS_EXEMPT_UP_TO_PAISE = 500_00
GST_PERCENT = 18
BOOKING_FEE_PAISE = 30_00  # demo fee per ticket


def _percent(paise: int, pct: int) -> int:
    return (paise * pct + 50) // 100  # round half up


def ticket_gst(category: str, price_paise: int) -> int:
    if category in SPORTS and price_paise <= SPORTS_EXEMPT_UP_TO_PAISE:
        return 0
    return _percent(price_paise, GST_PERCENT)


def quote(category: str, prices_paise: Iterable[int]) -> dict:
    prices = list(prices_paise)
    base = sum(prices)
    gst = sum(ticket_gst(category, p) for p in prices)
    fee = BOOKING_FEE_PAISE * len(prices)
    fee_gst = _percent(fee, GST_PERCENT)
    return {
        "ticketsPaise": base,
        "ticketGstPaise": gst,
        "bookingFeePaise": fee,
        "bookingFeeGstPaise": fee_gst,
        "totalPaise": base + gst + fee + fee_gst,
        "seatCount": len(prices),
        "note": "Demo tax rules, not tax advice.",
    }
