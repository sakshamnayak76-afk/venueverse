#!/bin/sh
# Container start-up: bring the database schema up to date, load seed data the first
# time only, then start the API. Extra arguments go to uvicorn (e.g. --reload in dev).
set -e
alembic upgrade head
python -m scripts.seed --if-empty
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" "$@"
