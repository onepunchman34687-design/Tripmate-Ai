import httpx
from fastapi import HTTPException

from .cache import TTLCache
from .config import Settings
from .http_client import UpstreamError, request_json

DEFAULT_OVERPASS_URL = "https://overpass-api.de/api/interpreter"
_cache = TTLCache(ttl_seconds=900)


def clear_cache() -> None:
    _cache.clear()


async def nearby_attractions(
    latitude: float,
    longitude: float,
    radius_meters: int = 8000,
    settings: Settings | None = None,
) -> dict:
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise HTTPException(status_code=422, detail="Coordinates are outside valid bounds")
    if not 500 <= radius_meters <= 20000:
        raise HTTPException(status_code=422, detail="Radius must be between 500 and 20000 meters")

    base_url = settings.overpass_base_url if settings else DEFAULT_OVERPASS_URL
    timeout = settings.geo_timeout_seconds + 10 if settings else 20.0
    retries = settings.geo_max_retries if settings else 1
    user_agent = settings.nominatim_user_agent if settings else "TripMateAI/0.2 (travel planning app; OpenStreetMap attribution)"
    _cache.ttl_seconds = max(0, settings.cache_places_seconds) if settings else 900

    key = f"{base_url}|{latitude:.3f}|{longitude:.3f}|{radius_meters}"
    cached = _cache.get(key)
    if cached is not None:
        return {**cached, "cached": True}

    query = f"""[out:json][timeout:20];
      (nwr(around:{radius_meters},{latitude},{longitude})[tourism~"attraction|museum|viewpoint|zoo|theme_park"];
       nwr(around:{radius_meters},{latitude},{longitude})[historic];
       nwr(around:{radius_meters},{latitude},{longitude})[leisure=park];
       nwr(around:{radius_meters},{latitude},{longitude})[natural=beach];);
      out center 20;"""
    try:
        data = await request_json(
            lambda: httpx.AsyncClient(timeout=timeout, follow_redirects=False),
            "post",
            base_url,
            data={"data": query},
            headers={"User-Agent": user_agent},
            timeout=timeout,
            retries=retries,
        )
    except UpstreamError as exc:
        raise HTTPException(status_code=503, detail="Nearby attractions are temporarily unavailable") from exc

    elements = data.get("elements", []) if isinstance(data, dict) else []
    results = []
    seen = set()
    for element in elements:
        tags = element.get("tags", {})
        name = tags.get("name")
        center = element.get("center", element)
        if not name or "lat" not in center or "lon" not in center or name.casefold() in seen:
            continue
        seen.add(name.casefold())
        category = next((tags[key] for key in ("tourism", "historic", "natural", "leisure") if tags.get(key)), "attraction")
        results.append(
            {
                "id": f"{element.get('type')}/{element.get('id')}",
                "name": name,
                "category": category,
                "latitude": center["lat"],
                "longitude": center["lon"],
                "description": tags.get("description") or f"Mapped as {category} in OpenStreetMap.",
            }
        )
    payload = {
        "provider": "OpenStreetMap Overpass",
        "attribution": "© OpenStreetMap contributors",
        "usage_policy": "https://operations.osmfoundation.org/policies/api/",
        "results": results[:20],
    }
    _cache.set(key, payload)
    return {**payload, "cached": False}
