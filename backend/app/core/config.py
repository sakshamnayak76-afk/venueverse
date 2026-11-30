"""App settings, read from environment variables (or the .env file)."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "VenueVerse API"
    version: str = "0.1.0"
    # Local Docker database by default; later this points at Supabase.
    database_url: str = "postgresql+asyncpg://venueverse:venueverse@localhost:5432/venueverse"
    cors_origins: list[str] = ["http://localhost:5173"]


settings = Settings()
