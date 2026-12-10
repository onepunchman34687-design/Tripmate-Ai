import httpx
from fastapi import HTTPException

from .cache import TTLCache
from .config import Settings
from .http_client import UpstreamError, request_json

DEFAULT_OVERPASS_URL = "https://overpass-api.de/api/interpreter"
_cache = TTLCache(ttl_seconds=900)


def clear_cache() -> None:
    _cache.clear()


def _clean(value: object) -> str:
    if not isinstance(value, str):
        return ''
    return ' '.join(value.split()).strip()


def _address(tags: dict[str, str]) -> str:
    parts = []
    for key in ('addr:housenumber', 'addr:street', 'addr:neighbourhood', 'addr:suburb', 'addr:city', 'addr:state', 'addr:postcode'):
        value = _clean(tags.get(key))
        if value and value not in parts:
            parts.append(value)
    return ', '.join(parts)


def _website(tags: dict[str, str]) -> str | None:
    for key in ('website', 'contact:website', 'url'):
        value = _clean(tags.get(key))
        if value.startswith('http://') or value.startswith('https://'):
            return value
    return None


def _image_url(tags: dict[str, str]) -> str | None:
    # Only keep direct image URLs already present in OpenStreetMap tags.
    # Do not guess image URLs from names.
    for key in ('image', 'image:url'):
        value = _clean(tags.get(key))
        if value.startswith('https://'):
            return value
    return None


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
      (nwr(around:{radius_meters},{latitude},{longitude})[tourism~"attraction|museum|viewpoint|zoo|theme_park|hotel|guest_house|hostel"];
       nwr(around:{radius_meters},{latitude},{longitude})[amenity~"restaurant|cafe"];
       nwr(around:{radius_meters},{latitude},{longitude})[historic];
       nwr(around:{radius_meters},{latitude},{longitude})[leisure=park];
       nwr(around:{radius_meters},{latitude},{longitude})[natural=beach];);
      out center tags 60;"""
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
        tags = element.get("tags", {}) or {}
        name = _clean(tags.get("name"))
        center = element.get("center", element)
        if not name or "lat" not in center or "lon" not in center or name.casefold() in seen:
            continue
        seen.add(name.casefold())
        category = next((tags[key] for key in ("tourism", "amenity", "historic", "natural", "leisure") if _clean(tags.get(key))), "place")
        mapped_type = 'hotel' if category in {'hotel', 'guest_house', 'hostel'} else 'restaurant' if category in {'restaurant', 'cafe'} else 'attraction'
        description = _clean(tags.get("description"))
        if not description:
            description = f"Mapped as {category.replace('_', ' ')} in OpenStreetMap. Details are not verified by TripMate."
        results.append(
            {
                "id": f"{element.get('type')}/{element.get('id')}",
                "name": name,
                "category": category,
                "kind": mapped_type,
                "latitude": center["lat"],
                "longitude": center["lon"],
                "description": description,
                "address": _address(tags) or None,
                "website": _website(tags),
                "image_url": _image_url(tags),
                "osm_url": f"https://www.openstreetmap.org/{element.get('type')}/{element.get('id')}",
                "source": "OpenStreetMap",
            }
        )
    payload = {
        "provider": "OpenStreetMap Overpass",
        "attribution": "© OpenStreetMap contributors",
        "usage_policy": "https://operations.osmfoundation.org/policies/api/",
        "results": results[:60],
    }
    _cache.set(key, payload)
    return {**payload, "cached": False}
