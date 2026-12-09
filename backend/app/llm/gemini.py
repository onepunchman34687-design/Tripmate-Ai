from typing import Any

import httpx

from ..schemas import ItineraryProposal, TripRequest
from .base import JsonHttpProvider, SYSTEM_INSTRUCTION, build_prompt


class GeminiProvider(JsonHttpProvider):
    name = "Gemini"

    def __init__(self, api_key: str, model: str = "gemini-3.8-flash", **kwargs):
        super().__init__(**kwargs)
        self.api_key = api_key
        self.model = model

    async def generate(self, trip: TripRequest, *, focus_day: int | None = None) -> tuple[str, ItineraryProposal]:
        payload = {
            "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
            "contents": [{"role": "user", "parts": [{"text": build_prompt(trip, focus_day)}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "responseJsonSchema": self.schema(),
                "temperature": 0.4,
            },
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        response = await self.call_and_validate(
            trip,
            model=self.model,
            url=url,
            headers={"x-goog-api-key": self.api_key, "Content-Type": "application/json"},
            payload=payload,
            focus_day=focus_day,
        )
        return self.model, response

    @staticmethod
    def extract_text(response: dict[str, Any]) -> str:
        try:
            parts = response["candidates"][0]["content"]["parts"]
            return "".join(part["text"] for part in parts if isinstance(part.get("text"), str))
        except (KeyError, IndexError, TypeError) as exc:
            from .base import ProviderError

            raise ProviderError("Gemini", "provider returned no itinerary text", retryable=False) from exc
