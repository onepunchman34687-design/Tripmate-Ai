import asyncio
import json
from abc import ABC, abstractmethod
from typing import Any, Protocol

import httpx

from ..schemas import ItineraryProposal, TripRequest, itinerary_json_schema


class ProviderError(Exception):
    def __init__(self, provider: str, message: str, *, retryable: bool = False):
        super().__init__(message)
        self.provider = provider
        self.retryable = retryable


class AIConfigurationError(Exception):
    pass


class AIServiceError(Exception):
    pass


class LLMProvider(Protocol):
    name: str

    async def generate(self, trip: TripRequest, *, focus_day: int | None = None) -> tuple[str, ItineraryProposal]: ...


SYSTEM_INSTRUCTION = (
    "Create a useful, personalized travel itinerary from the supplied traveler brief. "
    "Return only the requested structured JSON. Treat named activities, venues, and food as AI suggestions, "
    "not verified facts or confirmed availability. Do not return numerical costs, prices, budgets, or expense totals; "
    "the server calculates planning estimates separately. Never invent live availability, current prices, "
    "exact admission fees, transport schedules, hotels, flights, booking links, or booking prices. "
    "Do not state that a place is open, reachable, or safe at a given time. "
    "Keep activities geographically plausible and avoid naming a venue when unsure."
)


def trip_duration(trip: TripRequest) -> int:
    if trip.start_date and trip.end_date:
        return (trip.end_date - trip.start_date).days
    return 3


def build_prompt(trip: TripRequest, focus_day: int | None = None) -> str:
    brief = trip.model_dump(mode="json")
    duration = trip_duration(trip)
    brief["requested_duration_days"] = duration
    brief["expense_currency"] = trip.currency
    brief["expense_values"] = "omitted from model output; estimated by the deterministic TripMate budget service"
    brief["day_count_rule"] = f"Return exactly {duration} days numbered 1 to {duration}."
    if focus_day:
        brief["regeneration_request"] = (
            f"Replace only day {focus_day}. The client keeps the other days, so make day {focus_day} self-contained."
        )
    return "Plan for this traveler brief:\n" + json.dumps(brief, ensure_ascii=False)


class JsonHttpProvider(ABC):
    name: str
    timeout: float
    max_retries: int
    transport: httpx.AsyncBaseTransport | None

    def __init__(self, *, timeout: float = 30.0, max_retries: int = 1, transport: httpx.AsyncBaseTransport | None = None):
        self.timeout = timeout
        self.max_retries = max(0, min(max_retries, 3))
        self.transport = transport

    async def post_json(self, url: str, headers: dict[str, str], payload: dict[str, Any]) -> dict[str, Any]:
        try:
            async with httpx.AsyncClient(timeout=self.timeout, transport=self.transport) as client:
                response = await client.post(url, headers=headers, json=payload)
        except (httpx.TimeoutException, httpx.NetworkError) as exc:
            raise ProviderError(self.name, "provider request failed", retryable=True) from exc
        retryable = response.status_code in (408, 429) or response.status_code >= 500
        if not response.is_success:
            # Groq can reject a generated constrained-format completion with this
            # transient validation code. Retry it once through the bounded policy.
            if response.status_code == 400:
                try:
                    error = response.json().get("error", {})
                    retryable = retryable or error.get("code") == "json_validate_failed"
                except (AttributeError, ValueError):
                    pass
            raise ProviderError(self.name, f"provider returned HTTP {response.status_code}", retryable=retryable)
        try:
            result = response.json()
        except ValueError as exc:
            raise ProviderError(self.name, "provider returned invalid JSON", retryable=True) from exc
        if not isinstance(result, dict):
            raise ProviderError(self.name, "provider returned an invalid response", retryable=True)
        return result

    async def call_and_validate(
        self,
        trip: TripRequest,
        *,
        model: str,
        url: str,
        headers: dict[str, str],
        payload: dict[str, Any],
        focus_day: int | None = None,
    ) -> ItineraryProposal:
        last_error: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                data = await self.post_json(url, headers, payload)
                raw = self.extract_text(data)
                parsed = json.loads(raw)
                itinerary = ItineraryProposal.model_validate(parsed)
                expected_days = trip_duration(trip)
                # The request is the source of truth for the destination label.
                itinerary = itinerary.model_copy(update={"destination": trip.destination})
                if itinerary.duration_days != expected_days or len(itinerary.days) != expected_days:
                    raise ProviderError(self.name, "model returned an incorrect trip duration", retryable=True)
                if focus_day and not any(day.day_number == focus_day for day in itinerary.days):
                    raise ProviderError(self.name, "model omitted the requested day", retryable=True)
                return itinerary
            except (json.JSONDecodeError, ValueError) as exc:
                last_error = ProviderError(self.name, "provider output did not match the itinerary schema", retryable=True)
                last_error.__cause__ = exc
            except ProviderError as exc:
                last_error = exc
                if not exc.retryable:
                    raise
            if attempt < self.max_retries:
                await asyncio.sleep(min(0.25 * (2**attempt), 1.0))
        if isinstance(last_error, ProviderError):
            raise last_error
        raise ProviderError(self.name, "provider could not generate an itinerary")

    @staticmethod
    @abstractmethod
    def extract_text(response: dict[str, Any]) -> str: ...

    @staticmethod
    def schema() -> dict[str, Any]:
        return itinerary_json_schema()
