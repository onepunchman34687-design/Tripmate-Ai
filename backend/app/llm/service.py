import logging
from datetime import datetime, timezone

from ..config import Settings
from ..schemas import BudgetRequest, TripRequest
from ..services import calculate_budget
from .base import AIConfigurationError, AIServiceError, LLMProvider, ProviderError, trip_duration
from .groq import GroqProvider
from .vertex import VertexAIProvider, load_vertex_credentials
from .workflow import run_itinerary_graph

logger = logging.getLogger(__name__)


class ItineraryService:
    def __init__(self, providers: list[LLMProvider]):
        self.providers = providers

    async def generate(self, trip: TripRequest, *, focus_day: int | None = None) -> dict:
        if not self.providers:
            raise AIConfigurationError("No Groq API key is configured")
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
    groq_key: str | None = None,
) -> list[LLMProvider]:
    options = {
        "timeout": settings.ai_timeout_seconds,
        "max_retries": settings.ai_max_retries,
        "transport": transport,
    }
    providers: list[LLMProvider] = []
    credentials = load_vertex_credentials(settings)
    if credentials is not None:
        providers.append(
            VertexAIProvider(
                project=settings.google_cloud_project,
                location=settings.vertex_ai_location,
                model=settings.vertex_ai_model,
                credentials=credentials,
                **options,
            )
        )
    # A Groq key from this request wins. If this request has no key, use the server key.
    selected_groq_key = _clean_key(groq_key) or _clean_key(settings.groq_api_key)
    if selected_groq_key:
        providers.append(GroqProvider(selected_groq_key, models=settings.groq_models, **options))
    return providers


async def generate_itinerary(
    trip: TripRequest,
    settings: Settings,
    *,
    providers: list[LLMProvider] | None = None,
    focus_day: int | None = None,
    groq_key: str | None = None,
) -> dict:
    active = (
        providers
        if providers is not None
        else configured_providers(settings, groq_key=groq_key)
    )
    if not active:
        raise AIConfigurationError("No Groq API key is configured")
    return await run_itinerary_graph(active, trip, focus_day=focus_day)


__all__ = ["AIConfigurationError", "AIServiceError", "ItineraryService", "configured_providers", "generate_itinerary"]
