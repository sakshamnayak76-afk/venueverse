from app.services.pricing_service import quote, ticket_gst


def test_sports_tickets_up_to_500_rupees_have_no_gst():
    assert ticket_gst("cricket", 500_00) == 0
    assert ticket_gst("football", 299_00) == 0


def test_sports_tickets_above_500_rupees_have_18_percent():
    assert ticket_gst("indoor", 900_00) == 162_00


def test_concerts_have_18_percent_at_any_price():
    assert ticket_gst("concert", 400_00) == 72_00


def test_quote_adds_fee_and_gst_on_fee():
    q = quote("indoor", [900_00, 900_00])
    assert q == {
        "ticketsPaise": 1800_00, "ticketGstPaise": 324_00, "bookingFeePaise": 60_00, "bookingFeeGstPaise": 10_80,
        "totalPaise": 2194_80, "seatCount": 2, "note": "Demo tax rules, not tax advice.",
    }
