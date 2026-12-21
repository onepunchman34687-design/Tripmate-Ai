"""AviationStack flight lookup.

Only schedule and status fields are returned. AviationStack does not provide
fares or seat availability on this endpoint, so no price is shown.
"""

import logging

import httpx

from .config import Settings

logger = logging.getLogger(__name__)


class FlightServiceError(Exception):
    pass


def _clean(value: str | None) -> str:
    return (value or "").strip().upper()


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

    try:
        async with httpx.AsyncClient(timeout=settings.research_timeout_seconds) as client:
            response = await client.get(f"{settings.aviationstack_base_url.rstrip('/')}/flights", params=params)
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

    return {
        "provider": "AviationStack",
        "departure_iata": departure_iata,
        "arrival_iata": arrival_iata,
        "flight_date": flight_date,
        "count": len(flights),
        "flights": flights,
        "live_inventory": True,
        "prices_available": False,
        "message": "Schedule and status data from AviationStack. No fares or seats are included.",
        "disclaimer": "Times and status can change. Confirm the flight with the airline before you travel.",
    }
