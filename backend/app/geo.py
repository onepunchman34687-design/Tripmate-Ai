import asyncio
import time

import httpx
from fastapi import HTTPException

from .cache import TTLCache
from .config import Settings
from .http_client import UpstreamError, request_json

_nominatim_lock = asyncio.Lock()
_last_nominatim_request = 0.0
_search_cache = TTLCache(ttl_seconds=3600)
_reverse_cache = TTLCache(ttl_seconds=3600)

ATTRIBUTION = "© OpenStreetMap contributors"
USAGE_POLICY = "https://operations.osmfoundation.org/policies/nominatim/"


def clear_caches() -> None:
    _search_cache.clear()
    _reverse_cache.clear()


async def _nominatim_json(url: str, params: dict, settings: Settings) -> object:
    """Serialize Nominatim calls to at most one request per configured interval."""
    global _last_nominatim_request
    async with _nominatim_lock:
        delay = settings.geocode_min_interval_seconds - (time.monotonic() - _last_nominatim_request)
        if delay > 0:
            await asyncio.sleep(delay)
        _last_nominatim_request = time.monotonic()
        try:
            return await request_json(
                lambda: httpx.AsyncClient(timeout=settings.geo_timeout_seconds, follow_redirects=False),
                "get",
                url,
                params=params,
                headers={"User-Agent": settings.nominatim_user_agent},
                timeout=settings.geo_timeout_seconds,
                retries=settings.geo_max_retries,
            )
        except UpstreamError as exc:
            raise HTTPException(status_code=503, detail="Destination search is temporarily unavailable") from exc


async def search_places(query: str, settings: Settings) -> dict:
    query = " ".join(query.split())
    if len(query) < 2 or len(query) > 120:
        raise HTTPException(status_code=422, detail="Search must be between 2 and 120 characters")
    _search_cache.ttl_seconds = max(0, settings.cache_geocode_seconds)
    cache_key = f"{settings.nominatim_base_url}|{query.casefold()}"
    cached = _search_cache.get(cache_key)
    if cached is not None:
        return {**cached, "cached": True}

    results = await _nominatim_json(
        f"{settings.nominatim_base_url.rstrip('/')}/search",
        {"q": query, "format": "jsonv2", "limit": 8, "addressdetails": 1},
        settings,
    )
    if not isinstance(results, list):
        raise HTTPException(status_code=503, detail="Destination search returned an unexpected response")

    places = []
    for row in results:
        if not isinstance(row, dict):
            continue
        try:
            latitude, longitude = float(row["lat"]), float(row["lon"])
        except (KeyError, TypeError, ValueError):
            continue
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
            continue
        places.append(
            {
                "name": row.get("name") or row.get("display_name", ""),
                "label": row.get("display_name", ""),
                "latitude": latitude,
                "longitude": longitude,
                "osm_type": row.get("type"),
            }
        )
    payload = {
        "provider": "OpenStreetMap Nominatim",
        "attribution": ATTRIBUTION,
        "usage_policy": USAGE_POLICY,
        "results": places,
    }
    _search_cache.set(cache_key, payload)
    return {**payload, "cached": False}


async def reverse_geocode(latitude: float, longitude: float, settings: Settings) -> dict:
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise HTTPException(status_code=422, detail="Coordinates are outside valid bounds")
    _reverse_cache.ttl_seconds = max(0, settings.cache_geocode_seconds)
    key = f"{settings.nominatim_base_url}|{latitude:.4f}|{longitude:.4f}"
    cached = _reverse_cache.get(key)
    if cached is not None:
        return {**cached, "cached": True}

    result = await _nominatim_json(
        f"{settings.nominatim_base_url.rstrip('/')}/reverse",
        {"lat": latitude, "lon": longitude, "format": "jsonv2", "addressdetails": 1},
        settings,
    )
    if not isinstance(result, dict) or "lat" not in result or "lon" not in result:
        raise HTTPException(status_code=404, detail="No mapped place was found for these coordinates")

    payload = {
        "provider": "OpenStreetMap Nominatim",
        "attribution": ATTRIBUTION,
        "name": result.get("name") or result.get("display_name", ""),
        "label": result.get("display_name", ""),
        "latitude": float(result["lat"]),
        "longitude": float(result["lon"]),
        "address": result.get("address", {}),
    }
    _reverse_cache.set(key, payload)
    return {**payload, "cached": False}


async def calculate_route(
    coordinates: list[tuple[float, float]],
    base_url: str = "https://router.project-osrm.org",
    settings: Settings | None = None,
) -> dict:
    """Request a driving route from the public OSRM demo service."""
    if not 2 <= len(coordinates) <= 8:
        raise HTTPException(status_code=422, detail="A route needs 2 to 8 locations")
    if any(not (-90 <= lat <= 90 and -180 <= lon <= 180) for lat, lon in coordinates):
        raise HTTPException(status_code=422, detail="Coordinates are outside valid bounds")
    timeout = settings.geo_timeout_seconds if settings else 12.0
    retries = settings.geo_max_retries if settings else 1
    user_agent = settings.nominatim_user_agent if settings else "TripMateAI/0.2 (travel planning app)"
    path = ";".join(f"{lon},{lat}" for lat, lon in coordinates)
    try:
        data = await request_json(
            lambda: httpx.AsyncClient(timeout=timeout, follow_redirects=False),
            "get",
            f"{base_url.rstrip('/')}/route/v1/driving/{path}",
            params={"overview": "full", "geometries": "geojson", "steps": "false"},
            headers={"User-Agent": user_agent},
            timeout=timeout,
            retries=retries,
        )
    except UpstreamError as exc:
        raise HTTPException(status_code=503, detail="Route service is temporarily unavailable") from exc
    if not isinstance(data, dict) or data.get("code") != "Ok" or not data.get("routes"):
        raise HTTPException(status_code=404, detail="No driving route was found for these locations")
    route = data["routes"][0]
    return {
        "provider": "OSRM",
        "attribution": "© OpenStreetMap contributors · routing by OSRM",
        "distance_meters": route["distance"],
        "duration_seconds": route["duration"],
        "geometry": route["geometry"],
    }
