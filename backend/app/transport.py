"""Destination transport options: nearest airports and mapped railway stations.

Only names, locations, and distances are returned. No live rail or flight
inventory, fares, or seats are fetched. Every "Book now" link opens an external
provider search page and does not complete a booking.
"""

from urllib.parse import quote

import httpx
from fastapi import HTTPException

from . import geo
from .cache import TTLCache
from .config import Settings
from .flights import FlightServiceError, _distance_km as distance_km, nearby_airports
from .http_client import UpstreamError, request_json

_cache = TTLCache(ttl_seconds=900)
RAILWAY_RADIUS_METERS = 50000
# Shared public Overpass servers can be at capacity. Try these after the
# configured Overpass URL.
OVERPASS_FALLBACK_URLS = ("https://overpass.openstreetmap.fr/api/interpreter",)


def clear_cache() -> None:
    _cache.clear()


def _clean(value: object) -> str:
    if not isinstance(value, str):
        return ''
    return ' '.join(value.split()).strip()


async def railway_stations(
    latitude: float,
    longitude: float,
    settings: Settings,
    radius_meters: int = RAILWAY_RADIUS_METERS,
) -> list[dict]:
    """Return mapped railway stations near a point, nearest first."""
    cache_key = f"{settings.overpass_base_url}|{latitude:.3f}|{longitude:.3f}|{radius_meters}"
    cached = _cache.get(cache_key)
    if cached is not None:
        return cached  # type: ignore[return-value]

    query = f"""[out:json][timeout:20];
      (nwr(around:{radius_meters},{latitude},{longitude})["railway"~"station|halt"]["name"];);
      out center tags 40;"""
    # Shared Overpass servers can queue requests for a long time. Use a short
    # per-server attempt with no extra retries, then try the next server.
    timeout = 12.0
    data: object = None
    for base_url in (settings.overpass_base_url, *OVERPASS_FALLBACK_URLS):
        try:
            data = await request_json(
                lambda: httpx.AsyncClient(timeout=timeout, follow_redirects=False),
                "post",
                base_url,
                data={"data": query},
                headers={"User-Agent": settings.nominatim_user_agent},
                timeout=timeout,
                retries=0,
            )
            break
        except UpstreamError:
            continue
    if data is None:
        raise HTTPException(status_code=503, detail="Railway station data is temporarily unavailable")

    elements = data.get("elements", []) if isinstance(data, dict) else []
    stations: list[dict] = []
    seen: set[str] = set()
    for element in elements:
        tags = element.get("tags", {}) or {}
        name = _clean(tags.get("name"))
        center = element.get("center", element)
        if not name or "lat" not in center or "lon" not in center or name.casefold() in seen:
            continue
        seen.add(name.casefold())
        try:
            station_lat, station_lon = float(center["lat"]), float(center["lon"])
        except (TypeError, ValueError):
            continue
        code = _clean(tags.get("ref")).upper()
        stations.append(
            {
                "name": name,
                "code": code if 1 < len(code) <= 6 and " " not in code else "",
                "latitude": station_lat,
                "longitude": station_lon,
                "distance_km": round(distance_km(latitude, longitude, station_lat, station_lon), 1),
                "osm_url": f"https://www.openstreetmap.org/{element.get('type')}/{element.get('id')}",
            }
        )
    stations.sort(key=lambda item: item["distance_km"])
    stations = stations[:6]
    _cache.set(cache_key, stations)
    return stations


def _flight_book_url(settings: Settings, origin: str, airport: dict) -> str:
    city = airport.get("city") or airport.get("name") or airport["iata"]
    if origin:
        query = f"Flights from {origin} to {city} ({airport['iata']})"
    else:
        query = f"Flights to {city} ({airport['iata']})"
    return f"{settings.google_flights_url.rstrip('/')}?q={quote(query)}"


async def destination_transport(
    place: str,
    settings: Settings,
    *,
    origin: str = '',
    latitude: float | None = None,
    longitude: float | None = None,
) -> dict:
    """Find airports and railway stations that serve a destination place."""
    place = _clean(place)
    if len(place) < 2 or len(place) > 120:
        raise HTTPException(status_code=422, detail="Destination must be between 2 and 120 characters")
    if (latitude is None) != (longitude is None):
        raise HTTPException(status_code=422, detail="Provide latitude and longitude together")

    if latitude is None or longitude is None:
        try:
            found = await geo.search_places(place, settings)
        except HTTPException as exc:
            raise HTTPException(status_code=503, detail="Could not look up this place to find transport options.") from exc
        results = found.get("results") or []
        if not results:
            raise HTTPException(status_code=404, detail=f"No mapped place was found for '{place}'.")
        latitude = float(results[0]["latitude"])
        longitude = float(results[0]["longitude"])

    origin = _clean(origin)
    try:
        airports = nearby_airports(latitude, longitude, hint=place, limit=3)
    except FlightServiceError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    for airport in airports:
        airport["book_url"] = _flight_book_url(settings, origin, airport)
        airport["book_provider"] = "Google Flights"
        airport["book_label"] = "Book now"

    railway_note = ''
    try:
        stations = await railway_stations(latitude, longitude, settings)
    except HTTPException:
        # Overpass is a shared public service and can be at capacity. Keep the
        # airport list usable and say that railway data is not available now.
        stations = []
        railway_note = "Railway station data is temporarily unavailable. Try again later."
    railway = []
    for station in stations:
        railway.append(
            {
                **station,
                "book_url": settings.irctc_url,
                "book_provider": "IRCTC",
                "book_label": "Book now",
                "book_note": (
                    f"Enter {origin} to {place} on IRCTC to check trains and fares."
                    if origin
                    else "Enter your route on IRCTC to check trains and fares."
                ),
            }
        )

    return {
        "provider": "OurAirports airport reference · OpenStreetMap Overpass railway stations",
        "query": place,
        "resolved_place": {"latitude": latitude, "longitude": longitude},
        "airports": airports,
        "railway_stations": railway,
        "railway_note": railway_note,
        "links_are_external": True,
        "booking_completed": False,
        "message": "Names and distances come from bundled airport data and mapped OpenStreetMap stations. TripMate has not checked schedules, seats, or fares.",
        "disclaimer": "Book now opens an external provider search page. TripMate does not sell tickets or complete bookings. Check the station or airport before you book.",
    }
