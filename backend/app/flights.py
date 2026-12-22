"""AviationStack flight lookup.

Only schedule and status fields are returned. AviationStack does not provide
fares or seat availability on this endpoint, so no price is shown.
"""

import json
import logging
from functools import lru_cache
from math import asin, cos, radians, sin, sqrt
from pathlib import Path

import httpx

from .config import Settings

logger = logging.getLogger(__name__)

AIRPORTS_DATA_FILE = Path(__file__).resolve().parent / "data" / "airports.json"


class FlightServiceError(Exception):
    pass


def _clean(value: str | None) -> str:
    return (value or "").strip().upper()


@lru_cache(maxsize=1)
def _airport_rows() -> tuple[tuple, ...]:
    """Bundled OurAirports reference: IATA, name, city, latitude, longitude, country."""
    try:
        rows = json.loads(AIRPORTS_DATA_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return ()
    return tuple(
        tuple(row) for row in rows
        if isinstance(row, list) and len(row) == 6
    )


def _distance_km(a_lat: float, a_lon: float, b_lat: float, b_lon: float) -> float:
    earth_km = 6371.0
    d_lat = radians(b_lat - a_lat)
    d_lon = radians(b_lon - a_lon)
    h = sin(d_lat / 2) ** 2 + cos(radians(a_lat)) * cos(radians(b_lat)) * sin(d_lon / 2) ** 2
    return 2 * earth_km * asin(sqrt(h))


def nearest_airport(latitude: float, longitude: float, hint: str = "") -> dict:
    """Return the nearest scheduled-service airport with an IATA code."""
    rows = _airport_rows()
    if not rows:
        raise FlightServiceError("Airport reference data is not available")
    hint_key = " ".join(hint.split()).casefold()
    best_any: tuple[float, tuple] | None = None
    best_match: tuple[float, tuple] | None = None
    for row in rows:
        iata, name, city, lat, lon, country = row
        distance = _distance_km(latitude, longitude, float(lat), float(lon))
        if best_any is None or distance < best_any[0]:
            best_any = (distance, row)
        city_key = str(city).casefold()
        name_key = str(name).casefold()
        matches_hint = bool(hint_key) and distance <= 250 and bool(city_key) and (
            city_key == hint_key
            or (len(city_key) >= 4 and city_key in hint_key)
            or hint_key in name_key
        )
        if matches_hint and (best_match is None or distance < best_match[0]):
            best_match = (distance, row)
    distance, chosen = best_match or best_any  # type: ignore[misc]
    iata, name, city, lat, lon, country = chosen
    return {
        "iata": iata,
        "name": name,
        "city": city,
        "country": country,
        "latitude": float(lat),
        "longitude": float(lon),
        "distance_km": round(distance, 1),
    }


def nearby_airports(latitude: float, longitude: float, hint: str = "", limit: int = 3) -> list[dict]:
    """Return the nearest scheduled-service airports with an IATA code, nearest first.

    Airports that match the place hint (within 250 km) come before other nearby
    airports so that a city is not listed with a distant airport first.
    """
    rows = _airport_rows()
    if not rows:
        raise FlightServiceError("Airport reference data is not available")
    hint_key = " ".join(hint.split()).casefold()
    candidates: list[tuple[float, tuple]] = []
    for row in rows:
        distance = _distance_km(latitude, longitude, float(row[3]), float(row[4]))
        candidates.append((distance, row))
    candidates.sort(key=lambda item: item[0])

    def matches_hint(distance: float, row: tuple) -> bool:
        city_key = str(row[2]).casefold()
        name_key = str(row[1]).casefold()
        return bool(hint_key) and distance <= 250 and bool(city_key) and (
            city_key == hint_key
            or (len(city_key) >= 4 and city_key in hint_key)
            or hint_key in name_key
        )

    matched = [item for item in candidates if matches_hint(item[0], item[1])]
    rest = [item for item in candidates if not matches_hint(item[0], item[1])]
    chosen = (matched + rest)[: max(1, min(limit, 5))]
    results = []
    for distance, row in chosen:
        iata, name, city, lat, lon, country = row
        results.append(
            {
                "iata": iata,
                "name": name,
                "city": city,
                "country": country,
                "latitude": float(lat),
                "longitude": float(lon),
                "distance_km": round(distance, 1),
            }
        )
    return results


async def search_flights(
    settings: Settings,
    *,
    departure_iata: str,
    arrival_iata: str,
    flight_date: str | None = None,
    limit: int = 10,
    api_key: str | None = None,
) -> dict:
    key = (api_key or settings.aviationstack_api_key or "").strip()
    if not key:
        raise FlightServiceError("AviationStack API key is not configured")
    departure_iata = _clean(departure_iata)
    arrival_iata = _clean(arrival_iata)
    if len(departure_iata) != 3 or len(arrival_iata) != 3:
        raise FlightServiceError("Use three-letter IATA airport codes")

    params: dict[str, str | int] = {
        "access_key": key,
        "dep_iata": departure_iata,
        "arr_iata": arrival_iata,
        "limit": max(1, min(limit, 25)),
    }
    if flight_date:
        params["flight_date"] = flight_date

    requested_date = flight_date
    date_restricted = False
    try:
        async with httpx.AsyncClient(timeout=settings.research_timeout_seconds) as client:
            response = await client.get(f"{settings.aviationstack_base_url.rstrip('/')}/flights", params=params)
            if flight_date and response.status_code == 403:
                # Some AviationStack plans reject the flight_date filter. Retry once
                # for the current schedule and say so in the response.
                params.pop("flight_date", None)
                response = await client.get(f"{settings.aviationstack_base_url.rstrip('/')}/flights", params=params)
                flight_date = None
                date_restricted = True
        response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        logger.warning("AviationStack returned HTTP %s", exc.response.status_code)
        raise FlightServiceError("AviationStack rejected the flight request. Check the API key and plan limits.") from exc
    except (httpx.TimeoutException, httpx.NetworkError) as exc:
        raise FlightServiceError("AviationStack did not answer. Try again later.") from exc

    try:
        payload = response.json()
    except ValueError as exc:
        raise FlightServiceError("AviationStack returned a non-JSON response") from exc
    if payload.get("error"):
        message = payload["error"].get("message") if isinstance(payload["error"], dict) else str(payload["error"])
        raise FlightServiceError(f"AviationStack error: {message}")

    flights = []
    for item in payload.get("data", []):
        departure = item.get("departure") or {}
        arrival = item.get("arrival") or {}
        airline = item.get("airline") or {}
        flight = item.get("flight") or {}
        flights.append(
            {
                "flight_date": item.get("flight_date"),
                "status": item.get("flight_status"),
                "flight_number": flight.get("iata") or flight.get("number"),
                "airline": airline.get("name"),
                "departure_airport": departure.get("airport"),
                "departure_iata": departure.get("iata"),
                "departure_terminal": departure.get("terminal"),
                "departure_scheduled": departure.get("scheduled"),
                "departure_delay_minutes": departure.get("delay"),
                "arrival_airport": arrival.get("airport"),
                "arrival_iata": arrival.get("iata"),
                "arrival_terminal": arrival.get("terminal"),
                "arrival_scheduled": arrival.get("scheduled"),
                "arrival_delay_minutes": arrival.get("delay"),
            }
        )

    message = "Schedule and status data from AviationStack. No fares or seats are included."
    if date_restricted:
        message = (
            "AviationStack returned live schedules for today because the chosen flight date is not available on this "
            "API plan. No fares or seats are included."
        )
    return {
        "provider": "AviationStack",
        "departure_iata": departure_iata,
        "arrival_iata": arrival_iata,
        "flight_date": flight_date,
        "requested_flight_date": requested_date,
        "date_restricted": date_restricted,
        "count": len(flights),
        "flights": flights,
        "live_inventory": True,
        "prices_available": False,
        "message": message,
        "disclaimer": "Times and status can change. Confirm the flight with the airline before you travel.",
    }
