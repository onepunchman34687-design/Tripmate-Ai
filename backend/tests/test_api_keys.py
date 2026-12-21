import asyncio

from fastapi.testclient import TestClient

from app.config import Settings
from app.llm.service import configured_providers, generate_itinerary
from app.main import app

client = TestClient(app)
ORIGIN = "http://localhost:5173"


def _names_and_keys(providers):
    return [(provider.name, provider.api_key) for provider in providers]


def test_cors_preflight_allows_groq_key_header_only():
    response = client.options(
        "/api/planner/itineraries",
        headers={
            "Origin": ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type, x-groq-api-key",
        },
    )
    assert response.status_code == 200, response.text
    assert response.headers.get("access-control-allow-origin") == ORIGIN
    allowed = response.headers.get("access-control-allow-headers", "").lower()
    assert "x-groq-api-key" in allowed
    assert "x-gemini-api-key" not in allowed


def test_cors_allows_local_dev_5174_and_127_origin_but_not_unconfigured_origin():
    for origin in ("http://127.0.0.1:5174", "http://localhost:5174", "http://127.0.0.1:5173", "http://127.0.0.1:5175"):
        response = client.options(
            "/api/planner/itineraries",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type, x-groq-api-key",
            },
        )
        assert response.status_code == 200, (origin, response.text)
        assert response.headers.get("access-control-allow-origin") == origin

    blocked = client.options(
        "/api/planner/itineraries",
        headers={
            "Origin": "https://example.com",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert blocked.headers.get("access-control-allow-origin") is None


def test_cors_production_does_not_expand_unconfigured_origins():
    settings = Settings(_env_file=None, environment="production")
    assert settings.cors_origins == ["http://localhost:5173"]
    explicit = Settings(_env_file=None, cors_allow_origins="https://tripmate.example,https://admin.example")
    assert explicit.cors_origins == ["https://tripmate.example", "https://admin.example"]


def test_configured_providers_use_server_key_when_request_key_is_empty():
    settings = Settings(_env_file=None, groq_api_key="server-groq")
    providers = configured_providers(settings, groq_key=None)
    assert _names_and_keys(providers) == [("Groq", "server-groq")]


def test_configured_providers_use_request_key_before_server_key():
    settings = Settings(_env_file=None, groq_api_key="server-groq")
    providers = configured_providers(settings, groq_key=" browser-groq ")
    assert _names_and_keys(providers) == [("Groq", "browser-groq")]
    # Request keys stay in this call. They do not change shared settings.
    assert settings.groq_api_key == "server-groq"
    assert not hasattr(settings, "groq_api_key_request")


def test_blank_request_key_falls_back_to_server_key():
    settings = Settings(_env_file=None, groq_api_key="server-groq")
    providers = configured_providers(settings, groq_key="   ")
    assert _names_and_keys(providers) == [("Groq", "server-groq")]


def test_no_key_anywhere_gives_no_providers():
    settings = Settings(_env_file=None, groq_api_key=None)
    assert configured_providers(settings) == []
    assert configured_providers(settings, groq_key="") == []


def test_planner_passes_groq_key_without_mutating_shared_settings(monkeypatch):
    from app import main

    seen = {}

    async def fake_generate(_request, _settings, **kwargs):
        seen["groq_key"] = kwargs.get("groq_key")
        return {
            "destination": "Goa", "overview": "A mock validated itinerary response.",
            "duration_days": 1, "days": [{"day_number": 1, "title": "Coast day", "activities": [], "food_recommendations": [], "travel_suggestion": "Check local conditions."}],
            "estimated_expenses": [], "estimated_total": 0, "estimated_per_person": 0, "daily_average": 0,
            "currency": "INR", "provider": "Mock", "model": "mock-model", "generated_at": "2026-12-09T00:00:00+00:00", "disclaimer": "Mocked in tests.",
        }

    monkeypatch.setattr(main, "generate_itinerary", fake_generate)
    response = client.post(
        "/api/planner/itineraries",
        json={"origin": "Pune", "destination": "Goa", "budget": 12000},
        headers={"X-Groq-Api-Key": " browser-groq "},
    )
    assert response.status_code == 200, response.text
    assert seen == {"groq_key": "browser-groq"}
    assert not hasattr(main.settings, "groq_api_key_request")


def test_planner_without_key_header_leaves_shared_settings_unchanged(monkeypatch):
    from app import main

    async def fake_generate(_request, _settings, **_kwargs):
        return {
            "destination": "Goa", "overview": "A mock validated itinerary response.",
            "duration_days": 1, "days": [{"day_number": 1, "title": "Coast day", "activities": [], "food_recommendations": [], "travel_suggestion": "Check local conditions."}],
            "estimated_expenses": [], "estimated_total": 0, "estimated_per_person": 0, "daily_average": 0,
            "currency": "INR", "provider": "Mock", "model": "mock-model", "generated_at": "2026-12-09T00:00:00+00:00", "disclaimer": "Mocked in tests.",
        }

    monkeypatch.setattr(main, "generate_itinerary", fake_generate)
    before = main.settings.groq_api_key
    response = client.post("/api/planner/itineraries", json={"origin": "Pune", "destination": "Goa", "budget": 12000})
    assert response.status_code == 200, response.text
    assert main.settings.groq_api_key == before


def test_concurrent_requests_keep_their_own_keys(monkeypatch):
    from app import main
    from app.schemas import TripRequest

    key_a_done = asyncio.Event()
    release_a = asyncio.Event()
    seen = {}

    async def fake_generate(request, _settings, **kwargs):
        label = request.destination
        seen[label] = kwargs.get("groq_key")
        if label == "First":
            key_a_done.set()
            await release_a.wait()
        return {
            "destination": label, "overview": "A mock validated itinerary response.",
            "duration_days": 1, "days": [{"day_number": 1, "title": "Day", "activities": [], "food_recommendations": [], "travel_suggestion": "Check local conditions."}],
            "estimated_expenses": [], "estimated_total": 0, "estimated_per_person": 0, "daily_average": 0,
            "currency": "INR", "provider": "Mock", "model": "mock-model", "generated_at": "2026-12-09T00:00:00+00:00", "disclaimer": "Mocked in tests.",
        }

    monkeypatch.setattr(main, "generate_itinerary", fake_generate)

    async def run():
        task_a = asyncio.create_task(
            main.planner_proposal(
                TripRequest(origin="Pune", destination="First", budget=12000),
                x_groq_api_key="key-a",
            )
        )
        await key_a_done.wait()
        result_b = await main.planner_proposal(
            TripRequest(origin="Pune", destination="Second", budget=12000),
            x_groq_api_key="key-b",
        )
        release_a.set()
        result_a = await task_a
        return result_a, result_b

    result_a, result_b = asyncio.run(run())
    assert result_a["destination"] == "First"
    assert result_b["destination"] == "Second"
    assert seen == {"First": "key-a", "Second": "key-b"}


def test_generate_itinerary_with_request_key_uses_it_without_network(monkeypatch):
    settings = Settings(_env_file=None, groq_api_key="server-groq")
    captured = {}

    class FakeService:
        def __init__(self, providers):
            captured["providers"] = providers

        async def generate(self, _trip, *, focus_day=None):
            raise RuntimeError("stop after provider selection")

    monkeypatch.setattr("app.llm.service.ItineraryService", FakeService)
    from app.schemas import TripRequest

    trip = TripRequest(origin="Pune", destination="Goa", budget=12000)
    try:
        asyncio.run(generate_itinerary(trip, settings, groq_key="browser-groq"))
    except RuntimeError as exc:
        assert str(exc) == "stop after provider selection"
    assert _names_and_keys(captured["providers"]) == [("Groq", "browser-groq")]
