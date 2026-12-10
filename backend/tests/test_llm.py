import json

import httpx
import pytest
from pydantic import ValidationError

from app.config import Settings
from app.llm.base import AIConfigurationError, ProviderError, build_prompt
from app.llm.gemini import GeminiProvider
from app.llm.groq import GroqProvider
from app.llm.service import ItineraryService, configured_providers, generate_itinerary
from app.schemas import ItineraryProposal, TripRequest


def sample_proposal():
    return {
        "destination": "Goa",
        "overview": "A relaxed three-day Goa trip shaped around beaches, food, and local culture.",
        "duration_days": 3,
        "days": [
            {
                "day_number": day,
                "title": f"Day {day} at an easy pace",
                "activities": [{"time_of_day": "morning", "title": "Beach walk", "description": "Take an unhurried walk along a public beach.", "duration_minutes": 90}],
                "food_recommendations": [{"dish": "Goan thali", "description": "Try a regional meal; check ingredients and dietary needs."}],
                "travel_suggestion": "Check local conditions and use a licensed local transport option.",
            }
            for day in range(1, 4)
        ],
        "travel_suggestions": ["Keep plans flexible and verify current local guidance before travel."],
    }


def trip_request():
    return TripRequest(origin="Pune", destination="Goa", budget=12000, travellers=2, style="Balanced", interests=["food", "culture"])


class FakeProvider:
    name = "Mock"

    def __init__(self, *, fails=False):
        self.fails = fails
        self.calls = 0
        self.focus_days: list[int | None] = []

    async def generate(self, trip, *, focus_day=None):
        self.calls += 1
        self.focus_days.append(focus_day)
        if self.fails:
            raise ProviderError(self.name, "mock provider failure")
        return "mock-model", ItineraryProposal.model_validate(sample_proposal())


@pytest.mark.anyio
async def test_itinerary_service_uses_mock_provider_without_network():
    provider = FakeProvider()
    result = await ItineraryService([provider]).generate(trip_request())
    assert result["provider"] == "Mock"
    assert result["currency"] == "INR"
    assert len(result["days"]) == 3
    assert result["estimated_total"] == 18000
    assert result["estimate_quality"] == "rough"
    assert result["estimate_assumptions"]
    assert all(item["provenance"] == "estimated" for item in result["estimated_expenses"])
    assert "No live hotel" in result["disclaimer"]
    assert provider.calls == 1


@pytest.mark.anyio
async def test_itinerary_service_passes_focus_day_and_echoes_it():
    provider = FakeProvider()
    result = await ItineraryService([provider]).generate(trip_request(), focus_day=2)
    assert provider.focus_days == [2]
    assert result["focus_day"] == 2


@pytest.mark.anyio
async def test_gemini_failure_falls_back_to_groq_mock():
    fallback = FakeProvider()
    result = await ItineraryService([FakeProvider(fails=True), fallback]).generate(trip_request())
    assert result["provider"] == "Mock"
    assert fallback.calls == 1


@pytest.mark.anyio
async def test_no_configured_provider_fails_closed():
    with pytest.raises(AIConfigurationError):
        await generate_itinerary(trip_request(), Settings(_env_file=None, gemini_api_key=None, groq_api_key=None))


def test_itinerary_schema_rejects_wrong_day_sequence():
    payload = sample_proposal()
    payload["days"][1]["day_number"] = 4
    with pytest.raises(ValidationError):
        ItineraryProposal.model_validate(payload)


def test_prompt_forbids_costs_and_states_the_day_count():
    prompt = build_prompt(trip_request(), focus_day=2)
    body = json.loads(prompt.split("\n", 1)[1])
    assert body["requested_duration_days"] == 3
    assert "exactly 3 days" in body["day_count_rule"]
    assert "Replace only day 2" in body["regeneration_request"]
    assert "estimated by the deterministic TripMate budget service" in body["expense_values"]


@pytest.mark.anyio
async def test_gemini_adapter_uses_mock_transport_and_retries_invalid_output():
    calls = []

    async def handler(request: httpx.Request):
        calls.append(request)
        assert request.headers["x-goog-api-key"] == "test-gemini-key"
        body = json.loads(request.content)
        assert body["generationConfig"]["responseMimeType"] == "application/json"
        assert "responseJsonSchema" in body["generationConfig"]
        text = "{}" if len(calls) == 1 else json.dumps(sample_proposal())
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": text}]}}]})

    provider = GeminiProvider("test-gemini-key", model="test-flash", max_retries=1, transport=httpx.MockTransport(handler))
    model, result = await provider.generate(trip_request())
    assert model == "test-flash"
    assert result.destination == "Goa"
    assert len(calls) == 2


@pytest.mark.anyio
async def test_provider_rejects_wrong_day_count_from_provider():
    async def handler(_request: httpx.Request):
        payload = sample_proposal()
        payload["days"] = payload["days"][:2]
        payload["duration_days"] = 2
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(payload)}]}}]})

    provider = GeminiProvider("test-key", max_retries=0, transport=httpx.MockTransport(handler))
    with pytest.raises(ProviderError):
        await provider.generate(trip_request())


@pytest.mark.anyio
async def test_groq_falls_through_configured_models_with_mock_transport():
    attempted = []

    async def handler(request: httpx.Request):
        body = json.loads(request.content)
        attempted.append(body["model"])
        assert request.headers["Authorization"] == "Bearer test-groq-key"
        assert body["response_format"]["json_schema"]["strict"] is True
        if len(attempted) == 1:
            return httpx.Response(404, json={"error": {"message": "mock model unavailable"}})
        content = json.dumps(sample_proposal())
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    models = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"]
    provider = GroqProvider("test-groq-key", models=models, transport=httpx.MockTransport(handler))
    model, result = await provider.generate(trip_request())
    assert model == models[1]
    assert result.destination == "Goa"
    assert attempted == models


@pytest.mark.anyio
async def test_groq_retries_transient_json_validation_error():
    calls = 0

    async def handler(_request: httpx.Request):
        nonlocal calls
        calls += 1
        if calls == 1:
            return httpx.Response(400, json={"error": {"type": "invalid_request_error", "code": "json_validate_failed"}})
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(sample_proposal())}}]})

    provider = GroqProvider("test-groq-key", models=["qwen/qwen3.8-27b"], max_retries=1, transport=httpx.MockTransport(handler))
    model, result = await provider.generate(trip_request())
    assert model == "qwen/qwen3.8-27b"
    assert result.destination == "Goa"
    assert calls == 2


@pytest.mark.anyio
async def test_gemini_falls_through_models_on_busy_primary():
    attempted = []

    async def handler(request: httpx.Request):
        attempted.append(request.url.path)
        if len(attempted) == 1:
            return httpx.Response(503, json={"error": {"message": "mock model busy"}})
        content = json.dumps(sample_proposal())
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": content}]}}]})

    provider = GeminiProvider("test-key", model="busy-flash,backup-flash", max_retries=0, transport=httpx.MockTransport(handler))
    model, result = await provider.generate(trip_request())
    assert model == "backup-flash"
    assert result.destination == "Goa"
    assert len(attempted) == 2


@pytest.mark.anyio
async def test_retry_limit_is_bounded_and_does_not_use_real_network():
    calls = 0

    async def handler(_request: httpx.Request):
        nonlocal calls
        calls += 1
        return httpx.Response(503, json={"error": "mock unavailable"})

    provider = GeminiProvider("test-key", model="only-flash", max_retries=2, transport=httpx.MockTransport(handler))
    with pytest.raises(ProviderError):
        await provider.generate(trip_request())
    assert calls == 3


@pytest.mark.anyio
async def test_environment_settings_build_gemini_then_groq_fallback():
    settings = Settings(_env_file=None, gemini_api_key="g-test", groq_api_key="r-test", gemini_model="gemini-test", groq_models="openai/gpt-oss-120b,qwen/qwen3.8-27b")
    providers = configured_providers(settings)
    assert [provider.name for provider in providers] == ["Gemini", "Groq"]
    assert providers[0].model == "gemini-test"
    assert providers[1].models == ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"]
