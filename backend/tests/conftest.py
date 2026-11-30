"""Test setup: a separate database (venueverse_test), migrated and seeded once per run.

Needs PostgreSQL running. Locally that's the Docker database on port 5433
(`docker compose up db`). In GitHub Actions, CI starts its own Postgres.
"""
import asyncio
import os
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

import asyncpg
import pytest

TEST_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+asyncpg://venueverse:venueverse@localhost:5433/venueverse_test"
)
os.environ["DATABASE_URL"] = TEST_URL  # must be set before the app is imported
BACKEND = Path(__file__).resolve().parents[1]


async def _create_database_if_missing() -> None:
    url = urlparse(TEST_URL.replace("+asyncpg", ""))
    name = url.path.lstrip("/")
    admin = await asyncpg.connect(url._replace(path="/postgres").geturl())
    try:
        if not await admin.fetchval("SELECT 1 FROM pg_database WHERE datname = $1", name):
            await admin.execute(f'CREATE DATABASE "{name}"')
    finally:
        await admin.close()


@pytest.fixture(scope="session", autouse=True)
def database():
    asyncio.run(_create_database_if_missing())
    env = {**os.environ, "DATABASE_URL": TEST_URL}
    for cmd in (["alembic", "upgrade", "head"], [sys.executable, "-m", "scripts.seed"]):
        subprocess.run(cmd, cwd=BACKEND, env=env, check=True, capture_output=True)


@pytest.fixture(scope="session")
def client(database):
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as c:
        yield c
