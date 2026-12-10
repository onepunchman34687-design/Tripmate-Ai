import logging
from datetime import date, datetime, timedelta, timezone
from urllib.parse import quote, urlencode

from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, model_validator

from .config import get_settings
from .llm import AIConfigurationError, AIServiceError, generate_itinerary
from .schemas import BudgetRequest, Currency, SavedTripDraft, TripRequest
from .services import calculate_budget

logger = logging.getLogger(__name__)

settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="TripMate AI travel planning API. Budget values are planning estimates, not live quotes.",
)
# In local development allow any localhost/127.0.0.1 port (Vite may use 5175+).
# In production, or when CORS_ALLOW_ORIGINS is set, keep the exact allow list.
use_local_dev_origin_regex = (
    not settings.cors_allow_origins and settings.environment.lower() != "production"
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1)(:\d+)?$" if use_local_dev_origin_regex else None,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Gemini-Api-Key", "X-Groq-Api-Key"],
    max_age=600,
)


class TravelSearchRequest(BaseModel):
    origin: str = Field(min_length=2, max_length=100)
    destination: str = Field(min_length=2, max_length=100)
    start_date: date | None = None
    end_date: date | None = None
    travellers: int = Field(default=1, ge=1, le=30)
    currency: Currency = "INR"

    @staticmethod
    def _clean(value: str) -> str:
        return " ".join(value.split())

    @model_validator(mode="after")
    def validate_dates(self):
        if (self.start_date is None) != (self.end_date is None):
            raise ValueError("start_date and end_date must be provided together")
        if self.start_date and self.end_date and self.end_date <= self.start_date:
            raise ValueError("end_date must be after start_date")
        return self


def _travel_search_links(request: TravelSearchRequest, current_settings) -> dict:
    """Return external search links only. No inventory is fetched or implied."""
    origin = request._clean(request.origin)
    destination = request._clean(request.destination)
    has_dates = bool(request.start_date and request.end_date)
    dates = f" {request.start_date} to {request.end_date}" if has_dates else ""

    hotel_params = {"ss": destination, "group_adults": request.travellers, "no_rooms": 1, "selected_currency": request.currency}
    if has_dates:
        hotel_params["checkin"] = str(request.start_date)
        hotel_params["checkout"] = str(request.end_date)
    flight_query = quote(f"Flights from {origin} to {destination}{dates} for {request.travellers} travellers")
    directions = (
        f"{current_settings.google_maps_directions_url.rstrip('/')}/?api=1"
        f"&origin={quote(origin)}&destination={quote(destination)}&travelmode=transit"
    )

    def link(category: str, status: str, provider: str, url: str, *, note: str, **extra) -> dict:
        return {
            "category": category,
            "status": status,
            "provider": provider,
            "url": url,
            "external": True,
            "label": "External search" if status == "BOOKING_LINK" else "Directions only" if status == "DIRECTIONS" else "Unavailable",
            "availability_checked": False,
            "price_checked": False,
            "dates_included": has_dates and category in {"Hotels", "Flights"},
            "travellers_included": category in {"Hotels", "Flights"},
            "note": note,
            **extra,
        }

    results = [
        link(
            "Hotels", "BOOKING_LINK", "Booking.com",
            f"{current_settings.booking_hotels_url}?{urlencode(hotel_params)}",
            note="Opens a Booking.com search. Room types, prices, and availability are not checked by TripMate.",
        ),
        link(
            "Flights", "BOOKING_LINK", "Google Flights",
            f"{current_settings.google_flights_url}?q={flight_query}",
            note="Opens a Google Flights search. Fares and seats are not checked by TripMate.",
        ),
        link(
            "Buses", "BOOKING_LINK", "redBus",
            current_settings.redbus_url,
            note="Opens the redBus homepage. TripMate cannot confirm bus routes, seats, or fares.",
        ),
        link(
            "Trains", "UNAVAILABLE", "Indian Railways / IRCTC",
            current_settings.irctc_url,
            note="No authorized live rail data is connected. Use IRCTC or official enquiry for current information.",
            information_url=current_settings.indian_rail_enquiry_url,
        ),
        link(
            "Car rentals", "BOOKING_LINK", "Booking.com",
            current_settings.booking_cars_url,
            note="Opens a car rental search page. Vehicle availability and rates are not checked by TripMate.",
        ),
        link(
            "Local transit directions", "DIRECTIONS", "Google Maps",
            directions,
            note="Opens directions between the trip locations. Schedules and fares are not checked by TripMate.",
        ),
    ]
    return {
        "status": "BOOKING_LINKS",
        "live_inventory": False,
        "booking_completed": False,
        "message": "These links open external providers as searches. TripMate has not checked prices, schedules, seats, rooms, or availability.",
        "disclaimer": "Following a link does not complete a booking. Confirm all details on the provider site before you pay.",
        "results": results,
    }


@app.post("/api/travel/search-links")
def travel_search_links(request: TravelSearchRequest):
    return _travel_search_links(request, settings)


@app.get("/api/health")
def health():
    """Operator status. Never exposes credentials or secret values."""
    return {
        "status": "ok",
        "service": "tripmate-api",
        "version": settings.app_version,
        "environment": settings.environment,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "ai_configured": bool(settings.ai_provider_names),
        "supabase_configured": settings.supabase_configured,
        "checks": {
            "ai": {"configured": bool(settings.ai_provider_names), "providers": settings.ai_provider_names},
            "supabase": {"configured": settings.supabase_configured},
            "geocoding": {"provider": "OpenStreetMap Nominatim", "configured": bool(settings.nominatim_base_url)},
            "routing": {"provider": "OSRM", "configured": bool(settings.osrm_base_url)},
            "weather": {"provider": "Open-Meteo", "configured": bool(settings.open_meteo_base_url)},
            "places": {"provider": "OpenStreetMap Overpass", "configured": bool(settings.overpass_base_url)},
            "photos": {"provider": "Wikimedia Commons", "configured": bool(settings.wikimedia_commons_url)},
        },
    }


@app.get("/api/providers")
def provider_notes():
    """Public attribution and usage notes for the configured providers."""
    return {
        "services": [
            {
                "name": "OpenStreetMap Nominatim",
                "role": "Destination search and reverse geocoding",
                "attribution": "© OpenStreetMap contributors",
                "usage_policy": "https://operations.osmfoundation.org/policies/nominatim/",
                "limit_note": "Public instance allows at most one request per second. TripMate caches results and limits request rate.",
            },
            {
                "name": "OpenStreetMap Overpass",
                "role": "Nearby mapped places",
                "attribution": "© OpenStreetMap contributors",
                "usage_policy": "https://operations.osmfoundation.org/policies/api/",
                "limit_note": "Public instance is shared and can be rate limited. Results are cached for a short time.",
            },
            {
                "name": "OSRM demo server",
                "role": "Driving distance and route geometry",
                "attribution": "© OpenStreetMap contributors · routing by OSRM",
                "usage_policy": "https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server",
                "limit_note": "Demo server is for light use only and gives no availability guarantee.",
            },
            {
                "name": "Open-Meteo",
                "role": "Weather forecast",
                "attribution": "Weather data by Open-Meteo.com (CC BY 4.0)",
                "usage_policy": "https://open-meteo.com/en/terms",
                "limit_note": "Public API has fair-use limits and a forecast horizon of about 16 days.",
            },
            {
                "name": "Wikimedia Commons",
                "role": "Destination and place photos with attribution",
                "attribution": "Photos by Wikimedia Commons contributors; each photo links to its source page",
                "usage_policy": "https://commons.wikimedia.org/wiki/Commons:Licensing",
                "limit_note": "Photos are general destination images unless the page title matches the place. No photo is implied to show a venue when only a general image is found.",
            },
            {
                "name": "Booking.com, Google Flights, redBus, IRCTC",
                "role": "External search pages",
                "attribution": "Provider names and links are shown to users",
                "usage_policy": "Each provider's own terms apply",
                "limit_note": "No inventory, pricing, or booking API is connected. Links are searches only.",
            },
        ]
    }


@app.post("/api/budget/estimate")
def budget_estimate(request: BudgetRequest):
    return calculate_budget(request)


@app.post("/api/planner/proposals")
@app.post("/api/planner/itineraries")
async def planner_proposal(
    request: TripRequest,
    x_gemini_api_key: str | None = Header(default=None, alias="X-Gemini-Api-Key"),
    x_groq_api_key: str | None = Header(default=None, alias="X-Groq-Api-Key"),
):
    # Use keys for this request only. Do not put keys on shared settings.
    # Shared settings can be changed by another request at the same time.
    try:
        try:
            return await generate_itinerary(
                request,
                settings,
                request_provider=request.ai_provider,
                gemini_key=(x_gemini_api_key or "").strip() or None,
                groq_key=(x_groq_api_key or "").strip() or None,
            )  # type: ignore[call-arg]
        except TypeError:
            return await generate_itinerary(request, settings)  # type: ignore[call-arg]
    except AIConfigurationError as exc:
        logger.info("Itinerary request rejected: no AI provider is configured")
        raise HTTPException(
            status_code=503,
            detail="AI itinerary generation is not configured. Add your Gemini or Groq key in the API settings, or add it to the backend environment.",
        ) from exc
    except AIServiceError:
        logger.warning("Itinerary generation failed for all configured providers")
        raise HTTPException(
            status_code=502,
            detail="AI providers could not generate a valid itinerary. Your trip details are unchanged. Please retry.",
        )


@app.post("/api/trips/validate")
def validate_saved_trip(payload: SavedTripDraft):
    """Validate the browser persistence payload, including a saved itinerary.

    The browser stores this object in ``trips.trip_data``. Validation happens
    before saving so malformed itineraries are not written to the account.
    """
    return {"valid": True, "trip_data": payload.model_dump(mode="json", by_alias=True)}


@app.get("/api/destinations/search")
async def destination_search(q: str = Query(min_length=2, max_length=120)):
    """Forward a search to Nominatim; never substitute guessed coordinates."""
    from .geo import search_places

    return await search_places(q, settings)


@app.get("/api/destinations/reverse")
async def destination_reverse(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
):
    from .geo import reverse_geocode

    return await reverse_geocode(latitude, longitude, settings)


class RouteRequest(BaseModel):
    coordinates: list[tuple[float, float]] = Field(min_length=2, max_length=8)


@app.post("/api/routes/drive")
async def drive_route(request: RouteRequest):
    """Calculate a public OSRM driving route; coordinates are latitude, longitude pairs."""
    from .geo import calculate_route

    return await calculate_route(request.coordinates, settings.osrm_base_url, settings)


@app.get("/api/weather/forecast")
async def weather_forecast(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
    start_date: date | None = None,
    end_date: date | None = None,
):
    if (start_date is None) != (end_date is None) or (start_date and end_date and end_date < start_date):
        raise HTTPException(status_code=422, detail="Provide a valid start_date and end_date together")
    if start_date and end_date:
        today = date.today()
        if start_date < today:
            raise HTTPException(status_code=422, detail="Weather forecasts are not available for past travel dates")
        if end_date > today + timedelta(days=16):
            raise HTTPException(
                status_code=422,
                detail="Open-Meteo forecasts are available up to 16 days ahead; selected dates are outside that range",
            )
    from .weather import get_forecast

    return await get_forecast(
        latitude,
        longitude,
        start_date.isoformat() if start_date else None,
        end_date.isoformat() if end_date else None,
        settings.open_meteo_base_url,
        settings,
    )


@app.get("/api/places/nearby")
async def nearby_places(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
    radius_meters: int = Query(default=8000, ge=500, le=20000),
):
    from .places import nearby_attractions

    return await nearby_attractions(latitude, longitude, radius_meters, settings)


@app.get("/api/photos/destination")
async def destination_photos_endpoint(
    name: str = Query(min_length=2, max_length=120),
    region: str = Query(default="", max_length=120),
):
    from .photos import destination_photos

    return await destination_photos(name, region, settings)
