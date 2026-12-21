"""Optional Vertex AI itinerary provider.

Vertex AI uses Google Cloud credentials, not a simple API key. The provider is
only created when ``GOOGLE_CLOUD_PROJECT`` and usable credentials are present.
"""

import asyncio
import json
import logging
from typing import Any

from ..schemas import ItineraryProposal, TripRequest
from .base import JsonHttpProvider, SYSTEM_INSTRUCTION, build_prompt, ProviderError


logger = logging.getLogger(__name__)


class VertexAIProvider(JsonHttpProvider):
    name = "Vertex AI"

    def __init__(
        self,
        *,
        project: str,
        location: str,
        model: str,
        credentials: Any,
        **kwargs,
    ):
        super().__init__(**kwargs)
        self.project = project
        self.location = location
        self.model = model
        self.credentials = credentials

    def _endpoint(self) -> str:
        return (
            f"https://{self.location}-aiplatform.googleapis.com/v1/"
            f"projects/{self.project}/locations/{self.location}/publishers/google/"
            f"models/{self.model}:generateContent"
        )

    async def _access_token(self) -> str:
        def refresh() -> str:
            from google.auth.transport.requests import Request

            if self.credentials.expired or not self.credentials.token:
                self.credentials.refresh(Request())
            if not self.credentials.token:
                raise ProviderError(self.name, "Google Cloud credentials did not provide an access token")
            return self.credentials.token

        try:
            return await asyncio.to_thread(refresh)
        except Exception as exc:
            raise ProviderError(self.name, "Google Cloud authentication failed", retryable=False) from exc

    async def generate(self, trip: TripRequest, *, focus_day: int | None = None) -> tuple[str, ItineraryProposal]:
        if not self.model:
            raise ProviderError(self.name, "no Vertex AI model is configured")
        token = await self._access_token()
        payload = {
            "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
            "contents": [{"role": "user", "parts": [{"text": build_prompt(trip, focus_day)}]}],
            "generationConfig": {
                "temperature": 0.4,
                "responseMimeType": "application/json",
                "responseSchema": self.schema(),
            },
        }
        response = await self.call_and_validate(
            trip,
            model=self.model,
            url=self._endpoint(),
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            payload=payload,
            focus_day=focus_day,
        )
        return self.model, response

    @staticmethod
    def extract_text(response: dict[str, Any]) -> str:
        try:
            parts = response["candidates"][0]["content"]["parts"]
            for part in parts:
                if isinstance(part, dict) and isinstance(part.get("text"), str):
                    return part["text"]
        except (KeyError, IndexError, TypeError):
            pass
        raise ProviderError("Vertex AI", "provider returned no itinerary text", retryable=False)


from functools import lru_cache


@lru_cache(maxsize=16)
def _load_vertex_credentials_cached(
    project: str | None,
    service_account_json: str | None,
    credentials_path: str | None,
) -> Any | None:
    """Load Google credentials once per unique configuration."""
    if not project:
        return None
    if service_account_json:
        try:
            info = json.loads(service_account_json)
            from google.oauth2 import service_account

            return service_account.Credentials.from_service_account_info(
                info, scopes=["https://www.googleapis.com/auth/cloud-platform"]
            )
        except Exception:
            logger.warning("Invalid Google service account JSON")
            return None
    if credentials_path:
        try:
            from google.oauth2 import service_account

            return service_account.Credentials.from_service_account_file(
                credentials_path, scopes=["https://www.googleapis.com/auth/cloud-platform"]
            )
        except Exception:
            logger.warning("Could not load Google service account file")
            return None
    try:
        import google.auth

        credentials, _project = google.auth.default(
            scopes=["https://www.googleapis.com/auth/cloud-platform"]
        )
        return credentials
    except Exception:
        return None


def load_vertex_credentials(settings) -> Any | None:
    """Return cached Google credentials when they are available."""
    import os

    return _load_vertex_credentials_cached(
        settings.google_cloud_project,
        settings.google_service_account_json,
        os.getenv("GOOGLE_APPLICATION_CREDENTIALS"),
    )


def clear_vertex_credentials_cache() -> None:
    _load_vertex_credentials_cached.cache_clear()
