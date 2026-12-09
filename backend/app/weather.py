import httpx
from fastapi import HTTPException

from .cache import TTLCache
from .config import Settings
from .http_client import UpstreamError, request_json

DEFAULT_BASE_URL = "https://api.open-meteo.com/v1/forecast"
_cache = TTLCache(ttl_seconds=600)


def clear_cache() -> None:
    _cache.clear()


async def get_forecast(
    latitude: float,
    longitude: float,
    start_date: str | None = None,
    end_date: str | None = None,
    base_url: str = DEFAULT_BASE_URL,
    settings: Settings | None = None,
) -> dict:
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise HTTPException(status_code=422, detail="Coordinates are outside valid bounds")
    if settings:
        base_url = settings.open_meteo_base_url
        _cache.ttl_seconds = max(0, settings.cache_weather_seconds)
    timeout = settings.geo_timeout_seconds + 4 if settings else 12.0
    retries = settings.geo_max_retries if settings else 1
    user_agent = settings.nominatim_user_agent if settings else "TripMateAI/0.2 (travel planning app)"

    key = f"{base_url}|{latitude:.3f}|{longitude:.3f}|{start_date}|{end_date}"
    cached = _cache.get(key)
    if cached is not None:
        return {**cached, "cached": True}

    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max",
        "forecast_days": 7,
        "timezone": "auto",
    }
    if start_date and end_date:
        params.pop("forecast_days")
        params["start_date"] = start_date
        params["end_date"] = end_date
    try:
        data = await request_json(
            lambda: httpx.AsyncClient(timeout=timeout, follow_redirects=False),
            "get",
            base_url,
            params=params,
            headers={"User-Agent": user_agent},
            timeout=timeout,
            retries=retries,
        )
    except UpstreamError as exc:
        raise HTTPException(status_code=503, detail="Weather forecast is temporarily unavailable") from exc

    payload = {
        "provider": "Open-Meteo",
        "attribution": "Weather data by Open-Meteo.com (CC BY 4.0)",
        "usage_policy": "https://open-meteo.com/en/terms",
        "latitude": data.get("latitude"),
        "longitude": data.get("longitude"),
        "timezone": data.get("timezone"),
        "current": data.get("current"),
        "daily": data.get("daily"),
        "daily_units": data.get("daily_units"),
        "as_of": (data.get("current") or {}).get("time"),
    }
    _cache.set(key, payload)
    return {**payload, "cached": False}
