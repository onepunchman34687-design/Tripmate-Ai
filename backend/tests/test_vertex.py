import json

import httpx
import pytest
from types import SimpleNamespace

from app.config import Settings
from app.llm.service import configured_providers
from app.llm.vertex import (
    VertexAIProvider,
    clear_vertex_credentials_cache,
    load_vertex_credentials,
)
from app.schemas import TripRequest


def sample_proposal():
    return {
        "destination": "Goa",
        "overview": "A relaxed three-day Goa trip.",
        "duration_days": 3,
        "days": [
            {
                "day_number": day,
                "title": f"Day {day}",
                "activities": [{"time_of_day": "morning", "title": "Beach walk", "description": "Walk.", "duration_minutes": 90}],
                "food_recommendations": [{"dish": "Thali", "description": "Try a regional meal."}],
                "travel_suggestion": "Check local conditions.",
            }
            for day in range(1, 4)
        ],
        "travel_suggestions": ["Keep plans flexible."],
    }


def trip_request():
    return TripRequest(origin="Pune", destination="Goa", budget=12000, travellers=2, style="Balanced", interests=["food"])


def test_load_vertex_credentials_returns_none_without_project():
    clear_vertex_credentials_cache()
    settings = Settings(_env_file=None, google_cloud_project=None)
    assert load_vertex_credentials(settings) is None


def test_load_vertex_credentials_uses_service_account_json(monkeypatch):
    clear_vertex_credentials_cache()
    sentinel = object()

    def fake_from_info(info, scopes=None):
        return sentinel

    monkeypatch.setattr(
        "google.oauth2.service_account.Credentials.from_service_account_info",
        fake_from_info,
    )
    settings = Settings(
        _env_file=None,
        google_cloud_project="project-1",
        google_service_account_json='{"type":"service_account"}',
    )
    assert load_vertex_credentials(settings) is sentinel
    # The result is cached, so changing the patched function does not change it.
    monkeypatch.setattr(
        "google.oauth2.service_account.Credentials.from_service_account_info",
        lambda info, scopes=None: None,
    )
    assert load_vertex_credentials(settings) is sentinel
    clear_vertex_credentials_cache()


def test_load_vertex_credentials_caches_failures(monkeypatch):
    clear_vertex_credentials_cache()
    monkeypatch.setattr(
        "google.oauth2.service_account.Credentials.from_service_account_info",
        lambda info, scopes=None: (_ for _ in ()).throw(ValueError("bad json")),
    )
    settings = Settings(
        _env_file=None,
        google_cloud_project="project-1",
        google_service_account_json='{"type":"service_account"}',
    )
    assert load_vertex_credentials(settings) is None
    clear_vertex_credentials_cache()


@pytest.mark.anyio
async def test_vertex_provider_generates_itinerary_with_mock_transport():
    calls = []

    async def handler(request: httpx.Request):
        calls.append(request)
        assert request.headers["Authorization"] == "Bearer test-token"
        assert "projects/project-1/locations/us-central1/publishers/google/models/gemini-test:generateContent" in str(request.url)
        body = json.loads(request.content)
        assert body["generationConfig"]["responseMimeType"] == "application/json"
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(sample_proposal())}]}}]})

    credentials = SimpleNamespace(expired=False, token="test-token", refresh=lambda request: None)
    provider = VertexAIProvider(
        project="project-1",
        location="us-central1",
        model="gemini-test",
        credentials=credentials,
        transport=httpx.MockTransport(handler),
        max_retries=0,
    )
    model, result = await provider.generate(trip_request())
    assert model == "gemini-test"
    assert result.destination == "Goa"
    assert len(result.days) == 3
    assert len(calls) == 1


@pytest.mark.anyio
async def test_vertex_provider_refreshes_expired_credentials():
    refreshed = {"value": False}

    def refresh(request):
        refreshed["value"] = True
        credentials.token = "fresh-token"

    credentials = SimpleNamespace(expired=True, token="old-token", refresh=refresh)
    calls = []

    async def handler(request: httpx.Request):
        calls.append(request.headers["Authorization"])
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(sample_proposal())}]}}]})

    provider = VertexAIProvider(
        project="project-1",
        location="us-central1",
        model="gemini-test",
        credentials=credentials,
        transport=httpx.MockTransport(handler),
        max_retries=0,
    )
    await provider.generate(trip_request())
    assert refreshed["value"] is True
    assert calls == ["Bearer fresh-token"]


def test_configured_providers_adds_vertex_when_credentials_are_available(monkeypatch):
    clear_vertex_credentials_cache()
    credentials = SimpleNamespace(expired=False, token="test-token", refresh=lambda request: None)
    monkeypatch.setattr("app.llm.service.load_vertex_credentials", lambda settings: credentials)
    settings = Settings(_env_file=None, google_cloud_project="project-1", groq_api_key="groq-key")
    providers = configured_providers(settings)
    assert [provider.name for provider in providers] == ["Vertex AI", "Groq"]
    clear_vertex_credentials_cache()


def test_configured_providers_skips_vertex_without_credentials(monkeypatch):
    clear_vertex_credentials_cache()
    monkeypatch.setattr("app.llm.service.load_vertex_credentials", lambda settings: None)
    settings = Settings(_env_file=None, google_cloud_project="project-1", groq_api_key="groq-key")
    providers = configured_providers(settings)
    assert [provider.name for provider in providers] == ["Groq"]
    clear_vertex_credentials_cache()
