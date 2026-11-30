"""App settings, read from environment variables (or the .env file)."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "VenueVerse API"
    environment: str = "development"  # set ENVIRONMENT=production on the deployed server
    version: str = "0.1.0"
    # Local Docker database by default; later this points at Supabase.
    database_url: str = "postgresql+asyncpg://venueverse:venueverse@localhost:5432/venueverse"
    cors_origins: list[str] = ["http://localhost:5173"]

    # Auth. "dev" = the API signs its own tokens via /auth/dev-login (no password; local use only).
    # At deployment this becomes "supabase" and tokens come from Supabase Auth instead.
    auth_mode: str = "dev"
    jwt_secret: str = "dev-only-secret-change-me-before-deploying-0123456789"
    jwt_minutes: int = 60 * 24

    # Booking
    hold_minutes: int = 10
    max_seats_per_hold: int = 6


settings = Settings()
