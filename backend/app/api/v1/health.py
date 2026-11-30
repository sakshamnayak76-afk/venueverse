from fastapi import APIRouter

from app.core.config import settings
from app.db import database_ok

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict:
    """Used by the frontend status page and by Render's health check."""
    return {
        "status": "ok",
        "version": settings.version,
        "database": "ok" if await database_ok() else "unreachable",
    }
