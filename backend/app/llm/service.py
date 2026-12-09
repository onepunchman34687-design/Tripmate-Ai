import logging
from datetime import datetime, timezone
from typing import Literal

from ..config import Settings
from ..schemas import BudgetRequest, ItineraryProposal, TripRequest
from ..services import calculate_budget
from .base import AIConfigurationError, AIServiceError, LLMProvider, ProviderError, trip_duration
from .gemini import GeminiProvider
from .groq import GroqProvider

logger = logging.getLogger(__name__)


class ItineraryService:
    def __init__(self, providers: list[LLMProvider]):
        self.providers = providers

    async def generate(self, trip: TripRequest, *, focus_day: int | None = None) -> dict:
        if not self.providers:
            raise AIConfigurationError("No AI provider credentials are configured")
        days = trip_duration(trip)
        failures: list[str] = []
        for provider in self.providers:
            try:
                model, itinerary = await provider.generate(trip, focus_day=focus_day)
                budget = calculate_budget(
                    BudgetRequest(
                        days=days,
                        travellers=trip.travellers,
                        budget=trip.budget,
                        style=trip.style,
                        currency=trip.currency,
                    )
                )
                return {
                    **itinerary.model_dump(mode="json"),
                    "currency": trip.currency,
                    "estimated_expenses": [
                        {
                            "category": item["category"],
                            "label": item.get("label", item["category"]),
                            "amount": item["amount"],
                            "currency": trip.currency,
                            "provenance": item["provenance"],
                            "notes": budget["source"],
                        }
                        for item in budget["categories"]
                    ],
                    "estimated_total": budget["total"],
                    "estimated_per_person": budget["per_person"],
                    "daily_average": budget["daily_average"],
                    "estimate_assumptions": budget["assumptions"],
                    "estimate_quality": budget["estimate_quality"],
                    "rounding_unit": budget["rounding_unit"],
                    "estimate_precision_note": budget["precision_note"],
                    "budget_utilization_percent": budget["utilization_percent"],
                    "within_budget": budget["within_budget"],
                    "over_budget": budget["over_budget"],
                    "provider": provider.name,
                    "model": model,
                    "focus_day": focus_day,
                    "generated_at": datetime.now(timezone.utc).isoformat(),
                    "disclaimer": (
                        "AI-generated travel suggestions, not verified facts. Expenses are rough planning estimates "
                        "from TripMate's deterministic baseline, not live quotes. Verify opening hours, local conditions, "
                        "transport, entry requirements, and safety guidance before travel. "
                        "No live hotel, flight, transport, ticket, availability, or booking prices are provided."
                    ),
                }
            except ProviderError:
                failures.append(provider.name)
                logger.warning("Itinerary provider failed: %s", provider.name)
                continue
            except Exception:
                failures.append(provider.name)
                logger.exception("Unexpected itinerary provider error: %s", provider.name)
                continue
        raise AIServiceError(f"Itinerary providers failed: {', '.join(failures)}")


def _clean_key(value: str | None) -> str | None:
    cleaned = (value or "").strip()
    return cleaned or None


def configured_providers(
    settings: Settings,
    *,
    transport=None,
    request_provider: Literal["auto", "gemini", "groq"] | None = None,
    gemini_key: str | None = None,
    groq_key: str | None = None,
) -> list[LLMProvider]:
    mode = request_provider or "auto"
    options = {
        "timeout": settings.ai_timeout_seconds,
        "max_retries": settings.ai_max_retries,
        "transport": transport,
    }
    providers: list[LLMProvider] = []
    # A key from this request wins. If this request has no key, use the server key.
    # These values are local to this call. They are not put on the shared settings.
    selected_gemini_key = _clean_key(gemini_key) or _clean_key(settings.gemini_api_key)
    selected_groq_key = _clean_key(groq_key) or _clean_key(settings.groq_api_key)
    if mode in {"auto", "gemini"} and selected_gemini_key:
        providers.append(GeminiProvider(selected_gemini_key, model=settings.gemini_model, **options))
    if mode in {"auto", "groq"} and selected_groq_key:
        providers.append(GroqProvider(selected_groq_key, models=settings.groq_models, **options))
    return providers


async def generate_itinerary(
    trip: TripRequest,
    settings: Settings,
    *,
    providers: list[LLMProvider] | None = None,
    focus_day: int | None = None,
    request_provider: Literal["auto", "gemini", "groq"] | None = None,
    gemini_key: str | None = None,
    groq_key: str | None = None,
) -> dict:
    active = (
        providers
        if providers is not None
        else configured_providers(
            settings,
            request_provider=request_provider,
            gemini_key=gemini_key,
            groq_key=groq_key,
        )
    )
    return await ItineraryService(active).generate(trip, focus_day=focus_day)


__all__ = ["AIConfigurationError", "AIServiceError", "ItineraryService", "configured_providers", "generate_itinerary"]
