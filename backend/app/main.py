import asyncio
import contextlib
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api.v1 import admin, agent, auth, bookings, catalog, health, holds, payments
from app.core.config import settings
from app.db import SessionLocal
from app.services.booking_service import expire_holds

log = logging.getLogger("venueverse")


async def _expire_holds_forever(every_seconds: int = 30) -> None:
    """Background job: free seats from holds that ran out of time."""
    while True:
        try:
            async with SessionLocal() as db:
                if n := await expire_holds(db):
                    log.info("Expired %d hold(s)", n)
        except Exception:
            log.exception("expire_holds failed")
        await asyncio.sleep(every_seconds)


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Password-less dev sign-in must never run on a public server.
    if settings.environment == "production" and settings.auth_mode == "dev":
        raise RuntimeError("AUTH_MODE=dev is not allowed when ENVIRONMENT=production")
    task = asyncio.create_task(_expire_holds_forever())
    yield
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await task


app = FastAPI(title=settings.app_name, version=settings.version, lifespan=lifespan)

# Compress big responses (a stadium layout is ~5 MB of JSON, ~1 MB compressed).
app.add_middleware(GZipMiddleware, minimum_size=2048)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (health, catalog, auth, holds, payments, bookings, agent, admin):
    app.include_router(module.router, prefix="/api/v1")
