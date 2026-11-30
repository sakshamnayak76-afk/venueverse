"""Payment providers.

RazorpayProvider follows Razorpay's Standard Checkout docs:
- create an Order server-side (POST https://api.razorpay.com/v1/orders, Basic auth key_id:key_secret);
- Checkout returns razorpay_payment_id, razorpay_order_id, razorpay_signature;
- signature = HMAC-SHA256(order_id + "|" + razorpay_payment_id, key_secret), hex.
  Use the order_id WE stored, not the one sent back by the browser.
- Webhooks: X-Razorpay-Signature = HMAC-SHA256(raw request body, webhook_secret).

MockProvider is a local stand-in so the whole flow works before you have Razorpay keys.
"""
import hashlib
import hmac
import uuid

import httpx

from app.core.config import settings

RAZORPAY_API = "https://api.razorpay.com/v1"


class PaymentConfigError(RuntimeError):
    pass


def _hmac_hex(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


class MockProvider:
    name = "mock"
    key_id = ""

    async def create_order(self, amount_paise: int, receipt: str) -> str:
        return f"order_mock_{uuid.uuid4().hex[:14]}"


class RazorpayProvider:
    name = "razorpay"

    def __init__(self, key_id: str, key_secret: str, webhook_secret: str):
        if not (key_id.startswith("rzp_test_") and key_secret):
            raise PaymentConfigError("Set RAZORPAY_KEY_ID (rzp_test_...) and RAZORPAY_KEY_SECRET in backend/.env")
        self.key_id, self.key_secret, self.webhook_secret = key_id, key_secret, webhook_secret

    async def create_order(self, amount_paise: int, receipt: str) -> str:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.post(
                f"{RAZORPAY_API}/orders",
                auth=(self.key_id, self.key_secret),
                json={"amount": amount_paise, "currency": "INR", "receipt": receipt[:40]},
            )
        r.raise_for_status()
        return r.json()["id"]

    def payment_signature_ok(self, order_id: str, payment_id: str, signature: str) -> bool:
        expected = _hmac_hex(self.key_secret, f"{order_id}|{payment_id}".encode())
        return hmac.compare_digest(expected, signature)

    def webhook_signature_ok(self, raw_body: bytes, signature: str) -> bool:
        if not self.webhook_secret:
            return False
        return hmac.compare_digest(_hmac_hex(self.webhook_secret, raw_body), signature)


def get_provider() -> MockProvider | RazorpayProvider:
    if settings.payment_provider == "razorpay":
        return RazorpayProvider(settings.razorpay_key_id, settings.razorpay_key_secret, settings.razorpay_webhook_secret)
    if settings.environment == "production":
        raise PaymentConfigError("The mock payment provider is not allowed in production")
    return MockProvider()
