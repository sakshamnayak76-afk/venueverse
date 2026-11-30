# Phase 7: payment, bookings and QR tickets

## What this adds
- Price breakdown once seats are held: tickets + GST + booking fee + GST on the fee
  (`backend/app/services/pricing_service.py`, demo tax rules, labelled as not tax advice)
- Checkout (`backend/app/services/checkout_service.py`):
  - `POST /api/v1/payments/order` creates the payment order and extends your hold for the payment window
  - Razorpay Test Mode: Razorpay's own checkout window, then `POST /payments/verify` checks the
    HMAC-SHA256 signature of `order_id|payment_id` with your key secret
  - `POST /payments/webhook`: Razorpay's server-to-server confirmation (needs a public URL, so
    it's used after deployment)
  - Built-in TEST checkout (`PAYMENT_PROVIDER=mock`, the default) so everything works before you
    have Razorpay keys. It is refused in production.
  - Confirming twice (callback + webhook) is safe and returns the same booking
  - Paid but the hold had lapsed and the seats were taken: the payment is flagged `needs_refund`
- Bookings: code like `VV-7R427E`, one ticket per seat, a QR code per ticket (signed token),
  `GET /me/bookings`, `GET /bookings/{code}`
- Gate check-in: `POST /tickets/verify` (admin only; sign in as admin@venueverse.dev)
  returns valid / already_used / invalid
- Frontend: Pay button, test-checkout dialog, "My tickets" page, ticket page with QR codes and
  "Print or save as PDF"; prices show paise when there are any (₹770.80)
- Migration 0003: payments, bookings, tickets. A ticket's seat is UNIQUE, so the database itself
  refuses two tickets for one seat.
- 30 backend tests (Razorpay's network call is stubbed; signatures are computed exactly as Razorpay does)

## Install it
1. `docker compose down`
2. Unzip and copy:
       rm -rf /tmp/phase7 && unzip -o ~/Downloads/venueverse-phase7.zip -d /tmp/phase7
       cp -r /tmp/phase7/venueverse/. ~/projects/venueverse/
3. `docker compose up --build`
4. Buy a ticket: event page -> fly in -> pick seats -> sign in -> Hold -> Pay -> "Pay now"

## Switch to real Razorpay Test Mode (when you have keys)
1. Sign up at https://razorpay.com, open the Dashboard, switch the toggle to **Test Mode**
2. Account & Settings -> API Keys -> Generate Test Key. Copy the Key ID (rzp_test_...) and Secret
3. `cp backend/.env.example backend/.env`, then set:
       PAYMENT_PROVIDER=razorpay
       RAZORPAY_KEY_ID=rzp_test_...
       RAZORPAY_KEY_SECRET=...
4. `docker compose up --build`. "Pay" now opens Razorpay's window. Use Razorpay's test card/UPI
   details from their docs ("Test Card Details"). No real money moves in Test Mode.
   backend/.env is git-ignored: never commit it.

## Save to GitHub
    git add -A
    git commit -m "Phase 7: checkout (Razorpay test mode), bookings and QR tickets"
    git push
