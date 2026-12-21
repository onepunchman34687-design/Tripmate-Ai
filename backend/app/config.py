from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ENV_FILE = Path(__file__).resolve().parents[1] / ".env"


def _dev_origin_variants(origin: str) -> list[str]:
    """Return safe local-dev variants for one configured origin.

    This keeps CORS restricted to configured origins. It only adds localhost/
    127.0.0.1 swaps and common Vite ports for the same configured origin.
    """
    variants = [origin]
    try:
        parts = urlsplit(origin)
    except ValueError:
        return variants
    if parts.scheme not in {"http", "https"} or not parts.hostname:
        return variants

    hostnames = [parts.hostname]
    if parts.hostname == "localhost":
        hostnames.append("127.0.0.1")
    elif parts.hostname == "127.0.0.1":
        hostnames.append("localhost")

    ports = [parts.port]
    # Vite moves to the next free port when the preferred port is in use,
    # so development must cover the whole local Vite range, not only 5173/5174.
    for port in range(5173, 5181):
        if port not in ports:
            ports.append(port)

    for hostname in hostnames:
        for port in ports:
            netloc = f"{hostname}:{port}" if port else hostname
            candidate = urlunsplit((parts.scheme, netloc, "", "", "")).rstrip("/")
            if candidate not in variants:
                variants.append(candidate)
    return variants


def is_local_dev_origin(origin: str) -> bool:
    """True for a localhost/127.0.0.1 http origin on any port.

    Used only in non-production development, so any local Vite port works.
    Production and explicit CORS_ALLOW_ORIGINS never use this check.
    """
    try:
        parts = urlsplit(origin)
    except ValueError:
        return False
    return parts.scheme == "http" and parts.hostname in {"localhost", "127.0.0.1"}


class Settings(BaseSettings):
    app_name: str = "TripMate AI API"
    app_version: str = "0.2.0"
    environment: str = "development"
    frontend_origin: str = "http://localhost:5173"
    # Optional comma-separated override. Production should list exact origins only.
    cors_allow_origins: str | None = None

    # Groq LLM. The key is optional; without it itinerary generation fails closed.
    groq_api_key: str | None = None
    groq_models: str = "openai/gpt-oss-120b,qwen/qwen3.8-27b"
    ai_timeout_seconds: float = Field(default=60.0, gt=0, le=120)
    ai_max_retries: int = Field(default=1, ge=0, le=3)
    # Browser keys are passed per request (see planner endpoint). They are not
    # stored on this shared object: concurrent requests must not overwrite
    # each other's keys.

    # Flight inventory and travel research providers.
    aviationstack_api_key: str | None = None
    aviationstack_base_url: str = "https://api.aviationstack.com/v1"
    tavily_api_key: str | None = None
    tavily_base_url: str = "https://api.tavily.com"
    research_timeout_seconds: float = Field(default=20.0, gt=0, le=60)

    # Optional Google Cloud / Vertex AI itinerary provider. Credentials can be
    # a service account JSON string or application default credentials.
    google_cloud_project: str | None = None
    vertex_ai_location: str = "us-central1"
    vertex_ai_model: str = "gemini-2.0-flash-001"
    google_service_account_json: str | None = None

    # PostgreSQL for trips and planner checkpoints. No database features are
    # enabled when this is blank.
    database_url: str | None = None

    # Public geocoding, routing, weather and places services.
    nominatim_base_url: str = "https://nominatim.openstreetmap.org"
    nominatim_user_agent: str = "TripMateAI/0.2 (travel planning app; configure contact before production)"
    geocode_min_interval_seconds: float = Field(default=1.05, ge=0.0, le=10.0)
    geo_timeout_seconds: float = Field(default=8.0, gt=0, le=60)
    geo_max_retries: int = Field(default=1, ge=0, le=3)
    cache_geocode_seconds: int = Field(default=3600, ge=0, le=86400)
    cache_weather_seconds: int = Field(default=600, ge=0, le=86400)
    cache_places_seconds: int = Field(default=900, ge=0, le=86400)
    osrm_base_url: str = "https://router.project-osrm.org"
    open_meteo_base_url: str = "https://api.open-meteo.com/v1/forecast"
    overpass_base_url: str = "https://overpass-api.de/api/interpreter"
    wikimedia_commons_url: str = "https://commons.wikimedia.org/w/api.php"
    cache_photos_seconds: int = Field(default=3600, ge=0, le=86400)

    # External search pages. These are links only; no inventory API is configured.
    booking_hotels_url: str = "https://www.booking.com/searchresults.html"
    booking_cars_url: str = "https://www.booking.com/cars/index.html"
    google_flights_url: str = "https://www.google.com/travel/flights"
    redbus_url: str = "https://www.redbus.in/"
    irctc_url: str = "https://www.irctc.co.in/nget/train-search"
    indian_rail_enquiry_url: str = "https://enquiry.indianrail.gov.in/"
    google_maps_directions_url: str = "https://www.google.com/maps/dir/"

    model_config = SettingsConfigDict(env_file=BACKEND_ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origins(self) -> list[str]:
        raw = self.cors_allow_origins or self.frontend_origin
        origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
        if self.cors_allow_origins:
            return origins
        # Local development: allow the configured host on common Vite ports and
        # the localhost/127.0.0.1 variant. Production should set CORS_ALLOW_ORIGINS.
        if self.environment.lower() != "production":
            expanded: list[str] = []
            for origin in origins:
                for candidate in _dev_origin_variants(origin):
                    if candidate not in expanded:
                        expanded.append(candidate)
            return expanded
        return origins

    @property
    def database_configured(self) -> bool:
        return bool(self.database_url)


@lru_cache
def get_settings() -> Settings:
    return Settings()
