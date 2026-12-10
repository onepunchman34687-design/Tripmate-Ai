import re
import urllib.parse

import httpx
from fastapi import HTTPException

from .cache import TTLCache
from .config import Settings
from .http_client import request_json

_cache = TTLCache(ttl_seconds=3600)


def _clean(value: str | None) -> str:
    return " ".join((value or "").split()).strip()


def _wikimedia_commons_url(settings: Settings | None = None) -> str:
    if settings and settings.wikimedia_commons_url:
        return settings.wikimedia_commons_url
    return "https://commons.wikimedia.org/w/api.php"


def _placeholder(name: str, region: str) -> dict:
    return {
        "provider": "Wikimedia Commons",
        "attribution": "Photos by Wikimedia Commons contributors",
        "attribution_url": "https://commons.wikimedia.org/",
        "results": [
            {
                "name": name,
                "region": region,
                "kind": "destination",
                "image_url": None,
                "thumb_url": None,
                "source_url": "https://commons.wikimedia.org/",
                "description": "General destination area. No venue photo was found.",
                "is_general": True,
            }
        ],
    }


async def _fetch_wikimedia(name: str, settings: Settings) -> dict:
    timeout = settings.geo_timeout_seconds if settings else 8.0
    retries = settings.geo_max_retries if settings else 1
    user_agent = settings.nominatim_user_agent if settings else "TripMateAI/0.2 (travel planning app)"

    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": f"{name} filetype:bitmap",
        "gsrnamespace": 6,
        "gsrlimit": 12,
        "prop": "imageinfo",
        "iiprop": "url|extmetadata",
        "iiurlwidth": 800,
        "format": "json",
    }
    data = await request_json(
        lambda: httpx.AsyncClient(timeout=timeout, follow_redirects=True),
        "get",
        _wikimedia_commons_url(settings),
        params=params,
        headers={"User-Agent": user_agent},
        timeout=timeout,
        retries=retries,
    )
    if not isinstance(data, dict):
        return {"query": {"pages": {}}}
    return data


async def destination_photos(
    name: str,
    region: str = "",
    settings: Settings | None = None,
) -> dict:
    clean_name = _clean(name)
    clean_region = _clean(region)
    if not clean_name:
        raise HTTPException(status_code=422, detail="Destination name is required")
    if len(clean_name) > 120:
        raise HTTPException(status_code=422, detail="Destination name is too long")

    cache_key = f"{clean_name.lower()}|{clean_region.lower()}"
    current_settings = settings or Settings(_env_file=None)
    _cache.ttl_seconds = max(0, current_settings.cache_photos_seconds)
    cached = _cache.get(cache_key)
    if cached is not None:
        return {**cached, "cached": True}

    search_name = f"{clean_name} {clean_region}".strip()
    try:
        data = await _fetch_wikimedia(search_name, current_settings)
    except Exception:
        # Photos are optional. Return a safe placeholder instead of failing the page.
        payload = _placeholder(clean_name, clean_region)
        payload["provider_error"] = "Wikimedia Commons is temporarily unavailable"
        return payload

    pages = ((data.get("query") or {}).get("pages") or {}) if isinstance(data, dict) else {}
    results = []
    for page in pages.values():
        title = _clean(page.get("title"))
        if not title.startswith("File:"):
            continue
        imageinfo = (page.get("imageinfo") or [{}])[0]
        image_url = imageinfo.get("thumburl") or imageinfo.get("url")
        if not image_url:
            continue
        description_url = page.get("descriptionurl") or imageinfo.get("descriptionurl")
        if not description_url:
            description_url = f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}"
        results.append(
            {
                "name": clean_name,
                "region": clean_region,
                "kind": "destination",
                "title": re.sub(r"^File:", "", title),
                "image_url": image_url,
                "thumb_url": image_url,
                "source_url": description_url,
                "description": "Destination photo from Wikimedia Commons. It may not show a specific venue.",
                "is_general": True,
            }
        )
        if len(results) >= 6:
            break

    if not results:
        payload = _placeholder(clean_name, clean_region)
    else:
        payload = {
            "provider": "Wikimedia Commons",
            "attribution": "Photos by Wikimedia Commons contributors",
            "attribution_url": "https://commons.wikimedia.org/",
            "results": results,
        }
    _cache.set(cache_key, payload)
    return {**payload, "cached": False}


def clear_cache() -> None:
    _cache.clear()
