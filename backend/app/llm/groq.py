from typing import Any

from ..schemas import ItineraryProposal, TripRequest
from .base import JsonHttpProvider, SYSTEM_INSTRUCTION, build_prompt


class GroqProvider(JsonHttpProvider):
    name = "Groq"
    endpoint = "https://api.groq.com/openai/v1/chat/completions"

    def __init__(self, api_key: str, models: list[str] | tuple[str, ...] | str, **kwargs):
        super().__init__(**kwargs)
        self.api_key = api_key
        values = models.split(",") if isinstance(models, str) else models
        self.models = [model.strip() for model in values if model.strip()]

    async def generate(self, trip: TripRequest, *, focus_day: int | None = None) -> tuple[str, ItineraryProposal]:
        from .base import ProviderError

        if not self.models:
            raise ProviderError(self.name, "no Groq models are configured")
        last_error: ProviderError | None = None
        for model in self.models:
            payload = {
                "model": model,
                "messages": [
                    {"role": "system", "content": SYSTEM_INSTRUCTION},
                    {"role": "user", "content": build_prompt(trip, focus_day)},
                ],
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {"name": "trip_itinerary", "strict": True, "schema": self.schema()},
                },
                "temperature": 0.4,
            }
            try:
                response = await self.call_and_validate(
                    trip,
                    model=model,
                    url=self.endpoint,
                    headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"},
                    payload=payload,
                    focus_day=focus_day,
                )
                return model, response
            except ProviderError as exc:
                last_error = exc
                # Try the configured alternate model when a model is unavailable or returns bad output.
                continue
        raise last_error or ProviderError(self.name, "no Groq model could generate an itinerary")

    @staticmethod
    def extract_text(response: dict[str, Any]) -> str:
        try:
            content = response["choices"][0]["message"]["content"]
            if isinstance(content, str):
                return content
        except (KeyError, IndexError, TypeError):
            pass
        from .base import ProviderError

        raise ProviderError("Groq", "provider returned no itinerary text", retryable=False)
