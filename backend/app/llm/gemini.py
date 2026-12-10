from typing import Any

from ..schemas import ItineraryProposal, TripRequest
from .base import JsonHttpProvider, ProviderError, SYSTEM_INSTRUCTION, build_prompt


class GeminiProvider(JsonHttpProvider):
    name = "Gemini"

    def __init__(self, api_key: str, model: str | list[str] | tuple[str, ...] = "gemini-3.8-flash,gemini-flash-latest", **kwargs):
        super().__init__(**kwargs)
        self.api_key = api_key
        values = model.split(",") if isinstance(model, str) else model
        self.models = [value.strip() for value in values if value.strip()]
        self.model = self.models[0] if self.models else ""

    async def generate(self, trip: TripRequest, *, focus_day: int | None = None) -> tuple[str, ItineraryProposal]:
        if not self.models:
            raise ProviderError(self.name, "no Gemini models are configured")
        payload = {
            "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
            "contents": [{"role": "user", "parts": [{"text": build_prompt(trip, focus_day)}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "responseJsonSchema": self.schema(),
                "temperature": 0.4,
            },
        }
        last_error: ProviderError | None = None
        for model in self.models:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            try:
                response = await self.call_and_validate(
                    trip,
                    model=model,
                    url=url,
                    headers={"x-goog-api-key": self.api_key, "Content-Type": "application/json"},
                    payload=payload,
                    focus_day=focus_day,
                )
                return model, response
            except ProviderError as exc:
                last_error = exc
                # One model can be busy or unavailable. Try the next model.
                continue
        raise last_error or ProviderError(self.name, "no Gemini model could generate an itinerary")

    @staticmethod
    def extract_text(response: dict[str, Any]) -> str:
        try:
            parts = response["candidates"][0]["content"]["parts"]
            return "".join(part["text"] for part in parts if isinstance(part.get("text"), str))
        except (KeyError, IndexError, TypeError) as exc:
            raise ProviderError("Gemini", "provider returned no itinerary text", retryable=False) from exc
