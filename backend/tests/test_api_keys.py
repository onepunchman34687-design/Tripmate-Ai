import asyncio

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import app
from app.llm.service import configured_providers, generate_itinerary

client = TestClient(app)
ORIGIN = "http://localhost:5173"


def _trip_payload(**overrides):
    payload = {"origin": "Pune", "destination": "Goa", "budget": 12000}
    payload.update(overrides)
    return payload


def _names_and_keys(providers):
    return [(provider.name, provider.api_key) for provider in providers]


def test_cors_preflight_allows_custom_api_key_headers():
    response = client.options(
        "/api/planner/itineraries",
        headers={
            "Origin": ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type, x-gemini-api-key, x-groq-api-key",
        },
    )
    assert response.status_code == 200, response.text
    assert response.headers.get("access-control-allow-origin") == ORIGIN
    allowed = response.headers.get("access-control-allow-headers", "").lower()
    assert "x-gemini-api-key" in allowed
    assert "x-groq-api-key" in allowed


def test_cors_preflight_echoes_requested_gemini_key_header():
    response = client.options(
        "/api/planner/itineraries",
        headers={
            "Origin": ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "x-gemini-api-key",
        },
    )
    assert response.status_code == 200, response.text
    allowed = response.headers.get("access-control-allow-headers", "").lower()
    assert "x-gemini-api-key" in allowed


def test_cors_allows_local_dev_5174_and_127_origin_but_not_unconfigured_origin():
    for origin in ("http://127.0.0.1:5174", "http://localhost:5174", "http://127.0.0.1:5173", "http://127.0.0.1:5175"):
        response = client.options(
            "/api/planner/itineraries",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type, x-gemini-api-key, x-groq-api-key",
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


def test_configured_providers_use_server_keys_when_request_keys_are_empty():
    settings = Settings(_env_file=None, gemini_api_key="server-gemini", groq_api_key="server-groq")
    providers = configured_providers(settings, request_provider="auto", gemini_key=None, groq_key=None)
    assert _names_and_keys(providers) == [("Gemini", "server-gemini"), ("Groq", "server-groq")]


def test_configured_providers_use_request_keys_before_server_keys():
    settings = Settings(_env_file=None, gemini_api_key="server-gemini", groq_api_key="server-groq")
    providers = configured_providers(
        settings,
        request_provider="auto",
        gemini_key=" browser-gemini ",
        groq_key="browser-groq",
    )
    assert _names_and_keys(providers) == [("Gemini", "browser-gemini"), ("Groq", "browser-groq")]
    # Request keys stay in this call. They do not change shared settings.
    assert settings.gemini_api_key == "server-gemini"
    assert settings.groq_api_key == "server-groq"
    assert not hasattr(settings, "gemini_api_key_request")
    assert not hasattr(settings, "groq_api_key_request")


def test_configured_providers_fall_back_per_provider_when_only_one_request_key_is_given():
    settings = Settings(_env_file=None, gemini_api_key="server-gemini", groq_api_key="server-groq")
    providers = configured_providers(settings, request_provider="auto", gemini_key="browser-gemini", groq_key=None)
    assert _names_and_keys(providers) == [("Gemini", "browser-gemini"), ("Groq", "server-groq")]

    providers = configured_providers(settings, request_provider="auto", gemini_key=None, groq_key="browser-groq")
    assert _names_and_keys(providers) == [("Gemini", "server-gemini"), ("Groq", "browser-groq")]


def test_gemini_only_uses_gemini_and_ignores_groq():
    settings = Settings(_env_file=None, gemini_api_key="server-gemini", groq_api_key="server-groq")
    providers = configured_providers(
        settings,
        request_provider="gemini",
        gemini_key="browser-gemini",
        groq_key="browser-groq",
    )
    assert _names_and_keys(providers) == [("Gemini", "browser-gemini")]

    providers = configured_providers(settings, request_provider="gemini", gemini_key=None, groq_key="browser-groq")
    assert _names_and_keys(providers) == [("Gemini", "server-gemini")]


def test_groq_only_uses_groq_and_ignores_gemini():
    settings = Settings(_env_file=None, gemini_api_key="server-gemini", groq_api_key="server-groq")
    providers = configured_providers(
        settings,
        request_provider="groq",
        gemini_key="browser-gemini",
        groq_key="browser-groq",
    )
    assert _names_and_keys(providers) == [("Groq", "browser-groq")]

    providers = configured_providers(settings, request_provider="groq", gemini_key="browser-gemini", groq_key=None)
    assert _names_and_keys(providers) == [("Groq", "server-groq")]


def test_auto_with_no_request_keys_uses_both_server_keys_in_order():
    settings = Settings(_env_file=None, gemini_api_key="server-gemini", groq_api_key="server-groq")
    providers = configured_providers(settings, request_provider="auto")
    assert [name for name, _key in _names_and_keys(providers)] == ["Gemini", "Groq"]


def test_blank_request_keys_fall_back_to_server_keys():
    settings = Settings(_env_file=None, gemini_api_key="server-gemini", groq_api_key="server-groq")
    providers = configured_providers(settings, request_provider="auto", gemini_key="   ", groq_key="")
    assert _names_and_keys(providers) == [("Gemini", "server-gemini"), ("Groq", "server-groq")]


def test_no_key_anywhere_gives_no_providers_for_each_choice():
    settings = Settings(_env_file=None, gemini_api_key=None, groq_api_key=None)
    assert configured_providers(settings, request_provider="auto") == []
    assert configured_providers(settings, request_provider="gemini") == []
    assert configured_providers(settings, request_provider="groq") == []


def test_gemini_only_with_no_gemini_key_does_not_fall_back_to_groq():
    settings = Settings(_env_file=None, gemini_api_key=None, groq_api_key="server-groq")
    assert configured_providers(settings, request_provider="gemini", groq_key="browser-groq") == []


def test_groq_only_with_no_groq_key_does_not_fall_back_to_gemini():
    settings = Settings(_env_file=None, gemini_api_key="server-gemini", groq_api_key=None)
    assert configured_providers(settings, request_provider="groq", gemini_key="browser-gemini") == []


def test_planner_passes_request_keys_and_choice_without_mutating_shared_settings(monkeypatch):
    from app import main

    seen = {}

    async def fake_generate(request, _settings, **kwargs):
        seen["provider"] = kwargs.get("request_provider")
        seen["gemini_key"] = kwargs.get("gemini_key")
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
        json=_trip_payload(ai_provider="groq"),
        headers={"X-Gemini-Api-Key": " browser-gemini ", "X-Groq-Api-Key": "browser-groq"},
    )
    assert response.status_code == 200, response.text
    assert seen == {"provider": "groq", "gemini_key": "browser-gemini", "groq_key": "browser-groq"}
    assert not hasattr(main.settings, "gemini_api_key_request")
    assert not hasattr(main.settings, "groq_api_key_request")


def test_planner_without_key_headers_leaves_shared_settings_unchanged(monkeypatch):
    from app import main

    async def fake_generate(_request, _settings, **_kwargs):
        return {
            "destination": "Goa", "overview": "A mock validated itinerary response.",
            "duration_days": 1, "days": [{"day_number": 1, "title": "Coast day", "activities": [], "food_recommendations": [], "travel_suggestion": "Check local conditions."}],
            "estimated_expenses": [], "estimated_total": 0, "estimated_per_person": 0, "daily_average": 0,
            "currency": "INR", "provider": "Mock", "model": "mock-model", "generated_at": "2026-12-09T00:00:00+00:00", "disclaimer": "Mocked in tests.",
        }

    monkeypatch.setattr(main, "generate_itinerary", fake_generate)
    before = (main.settings.gemini_api_key, main.settings.groq_api_key)
    response = client.post("/api/planner/itineraries", json=_trip_payload(ai_provider="auto"))
    assert response.status_code == 200, response.text
    after = (main.settings.gemini_api_key, main.settings.groq_api_key)
    assert after == before


def test_concurrent_requests_keep_their_own_keys(monkeypatch):
    from app import main

    # Pause request A. Send request B. A must still use key A when it resumes.
    # With the old shared-settings code, B overwrites A and A uses B's key.
    key_a_done = asyncio.Event()
    release_a = asyncio.Event()
    seen = {}

    async def fake_generate(request, _settings, **kwargs):
        label = request.destination
        seen[label] = (kwargs.get("gemini_key"), kwargs.get("groq_key"), kwargs.get("request_provider"))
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
                __import__("app.schemas", fromlist=["TripRequest"]).TripRequest(origin="Pune", destination="First", budget=12000, ai_provider="gemini"),
                x_gemini_api_key="key-a",
                x_groq_api_key=None,
            )
        )
        await key_a_done.wait()
        result_b = await main.planner_proposal(
            __import__("app.schemas", fromlist=["TripRequest"]).TripRequest(origin="Pune", destination="Second", budget=12000, ai_provider="groq"),
            x_gemini_api_key=None,
            x_groq_api_key="key-b",
        )
        release_a.set()
        result_a = await task_a
        return result_a, result_b

    result_a, result_b = asyncio.run(run())
    assert result_a["destination"] == "First"
    assert result_b["destination"] == "Second"
    assert seen["First"] == ("key-a", None, "gemini")
    assert seen["Second"] == (None, "key-b", "groq")
    assert not hasattr(main.settings, "gemini_api_key_request")
    assert not hasattr(main.settings, "groq_api_key_request")


def test_generate_itinerary_with_request_keys_uses_them_without_network(monkeypatch):
    # Provider creation is local. No network call happens in this test.
    settings = Settings(_env_file=None, gemini_api_key="server-gemini", groq_api_key="server-groq")
    captured = {}

    class FakeService:
        def __init__(self, providers):
            captured["providers"] = providers

        async def generate(self, _trip, *, focus_day=None):
            raise RuntimeError("stop after provider selection")

    monkeypatch.setattr("app.llm.service.ItineraryService", FakeService)
    from app.schemas import TripRequest

    trip = TripRequest(origin="Pune", destination="Goa", budget=12000, ai_provider="auto")
    try:
        asyncio.run(generate_itinerary(trip, settings, request_provider="auto", gemini_key="browser-gemini", groq_key=None))
    except RuntimeError as exc:
        assert str(exc) == "stop after provider selection"
    assert _names_and_keys(captured["providers"]) == [("Gemini", "browser-gemini"), ("Groq", "server-groq")]


def test_request_keys_are_not_written_to_health_or_provider_notes(monkeypatch):
    from app import main

    monkeypatch.setattr(main, "settings", Settings(_env_file=None, gemini_api_key=None, groq_api_key=None))
    async def fake_generate(_request, _settings, **_kwargs):
        return {"destination": "Goa"}

    monkeypatch.setattr(main, "generate_itinerary", fake_generate)
    response = client.post(
        "/api/planner/itineraries",
        json=_trip_payload(ai_provider="auto"),
        headers={"X-Gemini-Api-Key": "browser-secret-gemini", "X-Groq-Api-Key": "browser-secret-groq"},
    )
    assert "browser-secret" not in response.text
    health = client.get("/api/health")
    assert "browser-secret" not in health.text
    notes = client.get("/api/providers")
    assert "browser-secret" not in notes.text
