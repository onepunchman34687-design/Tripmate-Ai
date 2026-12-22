from fastapi.testclient import TestClient

from app.main import app
from app.schemas import BudgetRequest
from app.services import calculate_budget

client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_travel_search_links_are_external_and_not_live_inventory():
    response = client.post("/api/travel/search-links", json={
        "origin": "Pune", "destination": "Goa", "start_date": "2027-01-10",
        "end_date": "2027-01-13", "travellers": 2,
    })
    assert response.status_code == 200
    payload = response.json()
    assert payload["live_inventory"] is False
    assert {item["category"] for item in payload["results"]} == {"Hotels", "Flights", "Buses", "Trains", "Car rentals", "Local transit directions"}
    train = next(item for item in payload["results"] if item["category"] == "Trains")
    assert train["status"] == "UNAVAILABLE"
    assert train["url"].startswith("https://www.irctc.co.in/")
    hotel = next(item for item in payload["results"] if item["category"] == "Hotels")
    assert hotel["status"] == "BOOKING_LINK"
    assert "checkin=2027-01-10" in hotel["url"]


def test_travel_search_links_reject_incomplete_dates():
    response = client.post("/api/travel/search-links", json={
        "origin": "Pune", "destination": "Goa", "start_date": "2027-01-10",
    })
    assert response.status_code == 422


def test_health_reports_configured_groq_and_database(monkeypatch):
    from app import main
    from app.config import Settings

    monkeypatch.setattr(main, "settings", Settings(
        _env_file=None,
        groq_api_key="test-groq-key",
        aviationstack_api_key="test-aviation-key",
        tavily_api_key="test-tavily-key",
        database_url="postgresql://postgres:postgres@localhost:5432/tripmate",
    ))
    result = client.get("/api/health").json()
    assert result["ai_configured"] is True
    assert result["database_configured"] is True
    assert result["checks"]["ai"]["providers"] == ["Groq"]
    assert result["checks"]["flights"]["configured"] is True
    assert result["checks"]["research"]["configured"] is True
    assert "supabase_configured" not in result


def test_budget_is_deterministic_and_has_provenance():
    result = calculate_budget(BudgetRequest(days=3, travellers=2, budget=30000))
    assert result["total"] == 18000
    assert result["remaining"] == 12000
    assert all(category["provenance"] == "estimated" for category in result["categories"])
    assert result["assumptions"]


def test_budget_overage_has_options():
    result = calculate_budget(BudgetRequest(days=7, travellers=4, budget=1000, style="Comfort"))
    assert not result["within_budget"]
    assert result["optimization"]


def test_invalid_budget_is_rejected():
    response = client.post("/api/budget/estimate", json={"days": 0, "travellers": 1, "budget": 0})
    assert response.status_code == 422


def test_provider_failure_returns_safe_502(monkeypatch):
    from app import main
    from app.llm import AIServiceError

    async def failing_generate(_request, _settings, **_kwargs):
        raise AIServiceError("providers failed")

    monkeypatch.setattr(main, "generate_itinerary", failing_generate)
    response = client.post("/api/planner/itineraries", json={"origin": "Pune", "destination": "Goa", "budget": 12000})
    assert response.status_code == 502
    assert "unchanged" in response.json()["detail"]


def test_health_and_provider_notes_expose_no_secret_values(monkeypatch):
    from app import main
    from app.config import Settings

    monkeypatch.setattr(main, "settings", Settings(
        _env_file=None,
        groq_api_key="secret-groq-value",
        aviationstack_api_key="secret-aviation-value",
        tavily_api_key="secret-tavily-value",
        database_url="postgresql://user:secret@localhost:5432/tripmate",
    ))
    health = client.get("/api/health")
    assert health.status_code == 200
    assert "Groq" in health.json()["checks"]["ai"]["providers"]
    assert "secret" not in health.text
    providers = client.get("/api/providers")
    assert providers.status_code == 200
    assert "secret" not in providers.text
    assert "OpenStreetMap" in providers.text


def test_planner_reports_ai_unavailable_without_provider_keys(monkeypatch):
    from app import main
    from app.config import Settings

    monkeypatch.setattr(main, "settings", Settings(_env_file=None, groq_api_key=None))
    response = client.post("/api/planner/proposals", json={"origin": "Pune", "destination": "Goa", "budget": 12000})
    assert response.status_code == 503
    assert "not configured" in response.json()["detail"]


def test_itinerary_endpoint_returns_mocked_structured_proposal(monkeypatch):
    from app import main

    async def mocked_generate(_request, _settings, **_kwargs):
        return {
            "destination": "Goa", "overview": "A mock validated itinerary response.",
            "duration_days": 1, "days": [{"day_number": 1, "title": "Coast day", "activities": [], "food_recommendations": [], "travel_suggestion": "Check local conditions."}],
            "estimated_expenses": [], "estimated_total": 0, "estimated_per_person": 0, "daily_average": 0,
            "currency": "INR", "provider": "Mock", "model": "mock-model", "generated_at": "2026-12-09T00:00:00+00:00", "disclaimer": "Mocked in tests.",
        }

    monkeypatch.setattr(main, "generate_itinerary", mocked_generate)
    response = client.post("/api/planner/itineraries", json={"origin": "Pune", "destination": "Goa", "budget": 12000})
    assert response.status_code == 200
    assert response.json()["provider"] == "Mock"
    assert response.json()["days"][0]["day_number"] == 1


def test_invalid_trip_dates_are_rejected():
    response = client.post("/api/planner/proposals", json={"origin": "Pune", "destination": "Goa", "budget": 12000, "start_date": "2027-01-10", "end_date": "2027-01-10"})
    assert response.status_code == 422


def test_drive_route_uses_selected_coordinates(monkeypatch):
    from app import geo

    async def mocked_route(coordinates, base_url, _settings=None):
        assert coordinates == [(19.07, 72.87), (26.91, 75.79)]
        assert base_url == "https://router.project-osrm.org"
        return {"distance_meters": 1150000, "duration_seconds": 54000, "geometry": {"type": "LineString", "coordinates": [[72.87, 19.07], [75.79, 26.91]]}}

    monkeypatch.setattr(geo, "calculate_route", mocked_route)
    response = client.post("/api/routes/drive", json={"coordinates": [[19.07, 72.87], [26.91, 75.79]]})
    assert response.status_code == 200
    assert response.json()["distance_meters"] == 1150000


def test_drive_route_rejects_out_of_range_coordinates():
    response = client.post("/api/routes/drive", json={"coordinates": [[91, 72], [26, 75]]})
    assert response.status_code == 422


def test_weather_endpoint_uses_destination_coordinates(monkeypatch):
    from app import weather

    async def mocked_forecast(latitude, longitude, start_date=None, end_date=None, base_url=None, _settings=None):
        assert (latitude, longitude) == (18.52, 73.85)
        assert (start_date, end_date) == (None, None)
        assert base_url == "https://api.open-meteo.com/v1/forecast"
        return {"provider": "Open-Meteo", "current": {"temperature_2m": 27}, "daily": {"time": ["2026-12-10"]}}

    monkeypatch.setattr(weather, "get_forecast", mocked_forecast)
    response = client.get("/api/weather/forecast", params={"latitude": 18.52, "longitude": 73.85})
    assert response.status_code == 200
    assert response.json()["current"]["temperature_2m"] == 27


def test_nearby_places_endpoint(monkeypatch):
    from app import places

    async def mocked_places(latitude, longitude, radius_meters=8000, _settings=None):
        assert (latitude, longitude, radius_meters) == (26.91, 75.79, 8000)
        return {"provider": "OpenStreetMap Overpass", "attribution": "© OpenStreetMap contributors", "results": []}

    monkeypatch.setattr(places, "nearby_attractions", mocked_places)
    response = client.get("/api/places/nearby", params={"latitude": 26.91, "longitude": 75.79})
    assert response.status_code == 200
    assert response.json()["provider"] == "OpenStreetMap Overpass"


def test_weather_rejects_dates_beyond_forecast_horizon():
    from datetime import date, timedelta

    future = (date.today() + timedelta(days=20)).isoformat()
    response = client.get("/api/weather/forecast", params={"latitude": 18.52, "longitude": 73.85, "start_date": future, "end_date": future})
    assert response.status_code == 422


def test_destination_search_returns_only_provider_coordinates(monkeypatch):
    from app import geo

    async def mocked_search(query, _settings):
        assert query == "Jaipur"
        return {"provider": "OpenStreetMap Nominatim", "results": [{"name": "Jaipur", "label": "Jaipur, Rajasthan", "latitude": 26.91, "longitude": 75.79}]}

    monkeypatch.setattr(geo, "search_places", mocked_search)
    response = client.get("/api/destinations/search", params={"q": "Jaipur"})
    assert response.status_code == 200
    assert response.json()["results"][0]["latitude"] == 26.91


def test_trips_endpoints_use_local_storage_without_database(monkeypatch):
    from app import main
    from app.config import Settings

    monkeypatch.setattr(main, "settings", Settings(_env_file=None, database_url=None))
    listed = client.get("/api/trips")
    assert listed.status_code == 200
    assert listed.json()["storage"] == "local"
    assert listed.json()["trips"] == []
    assert client.post("/api/trips", json={
        "from": "Pune", "destination": "Goa", "budget": 12000,
    }).status_code == 503
    assert client.delete("/api/trips/example").status_code == 503


def test_flight_search_reports_503_without_aviationstack_key(monkeypatch):
    from app import main
    from app.config import Settings

    monkeypatch.setattr(main, "settings", Settings(_env_file=None, aviationstack_api_key=None))
    response = client.get("/api/flights/search", params={"departure_iata": "DEL", "arrival_iata": "GOI"})
    assert response.status_code == 503
    assert "AviationStack" in response.json()["detail"]


def test_flight_search_retries_without_rejected_date(monkeypatch):
    import httpx
    from app import flights, main
    from app.config import Settings

    calls = []

    class FakeResponse:
        def __init__(self, status_code, payload):
            self.status_code = status_code
            self._payload = payload

        def raise_for_status(self):
            if self.status_code >= 400:
                request = httpx.Request("GET", "https://example.test")
                raise httpx.HTTPStatusError("error", request=request, response=httpx.Response(self.status_code, request=request))

        def json(self):
            return self._payload

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url, params=None):
            calls.append(dict(params or {}))
            if "flight_date" in (params or {}):
                return FakeResponse(403, {"error": {"message": "restricted"}})
            return FakeResponse(200, {"data": [{
                "flight_date": "2026-12-22",
                "flight_status": "scheduled",
                "departure": {"iata": "PNQ", "scheduled": "2026-12-22T08:00:00+00:00"},
                "arrival": {"iata": "DEL"},
                "airline": {"name": "IndiGo"},
                "flight": {"iata": "6E 100"},
            }]})

    monkeypatch.setattr(flights.httpx, "AsyncClient", FakeClient)
    monkeypatch.setattr(main, "settings", Settings(_env_file=None, aviationstack_api_key="test-key"))
    response = client.get("/api/flights/search", params={"departure_iata": "PNQ", "arrival_iata": "DEL", "flight_date": "2027-01-10"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["count"] == 1
    assert payload["date_restricted"] is True
    assert payload["requested_flight_date"] == "2027-01-10"
    assert payload["flight_date"] is None
    assert "flight_date" not in calls[-1]


def test_nearest_airport_lookup_uses_trip_coordinates():
    response = client.get("/api/flights/airport", params={"q": "Mumbai", "latitude": 19.076, "longitude": 72.877})
    assert response.status_code == 200
    payload = response.json()
    assert payload["airport"]["iata"] == "BOM"
    assert payload["airport"]["distance_km"] < 25


def test_nearest_airport_lookup_prefers_city_airport():
    response = client.get("/api/flights/airport", params={"q": "New Delhi", "latitude": 28.6139, "longitude": 77.209})
    assert response.status_code == 200
    assert response.json()["airport"]["iata"] == "DEL"


def test_nearest_airport_lookup_rejects_half_coordinates():
    response = client.get("/api/flights/airport", params={"q": "Mumbai", "latitude": 19.076})
    assert response.status_code == 422


def test_destination_transport_lists_airports_and_railway_with_external_links(monkeypatch):
    from app import transport

    async def mocked_stations(latitude, longitude, _settings, radius_meters=transport.RAILWAY_RADIUS_METERS):
        assert (round(latitude, 3), round(longitude, 3)) == (15.299, 74.124)
        return [
            {
                "name": "Madgaon Junction",
                "latitude": 15.271,
                "longitude": 73.958,
                "distance_km": 18.5,
                "osm_url": "https://www.openstreetmap.org/node/1",
            }
        ]

    monkeypatch.setattr(transport, "railway_stations", mocked_stations)
    response = client.get(
        "/api/destinations/transport",
        params={"q": "Goa", "origin": "Pune", "latitude": 15.299, "longitude": 74.124},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["booking_completed"] is False
    assert payload["links_are_external"] is True
    assert payload["airports"][0]["iata"] == "GOI"
    assert payload["airports"][0]["book_url"].startswith("https://www.google.com/travel/flights")
    assert "Pune" in payload["airports"][0]["book_url"] or "GOI" in payload["airports"][0]["book_url"]
    station = payload["railway_stations"][0]
    assert station["name"] == "Madgaon Junction"
    assert station["book_url"].startswith("https://www.irctc.co.in/")
    assert "Pune to Goa" in station["book_note"]


def test_destination_transport_keeps_airports_when_railway_data_fails(monkeypatch):
    from fastapi import HTTPException
    from app import transport

    async def broken_stations(latitude, longitude, _settings, radius_meters=transport.RAILWAY_RADIUS_METERS):
        raise HTTPException(status_code=503, detail="Railway station data is temporarily unavailable")

    monkeypatch.setattr(transport, "railway_stations", broken_stations)
    response = client.get(
        "/api/destinations/transport",
        params={"q": "Goa", "latitude": 15.299, "longitude": 74.124},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["airports"]
    assert payload["railway_stations"] == []
    assert "temporarily unavailable" in payload["railway_note"]


def test_destination_transport_rejects_half_coordinates():
    response = client.get("/api/destinations/transport", params={"q": "Goa", "latitude": 15.299})
    assert response.status_code == 422


def test_travel_research_reports_503_without_tavily_key(monkeypatch):
    from app import main
    from app.config import Settings

    monkeypatch.setattr(main, "settings", Settings(_env_file=None, tavily_api_key=None))
    response = client.get("/api/research/travel", params={"query": "hotels in Goa"})
    assert response.status_code == 503
    assert "Tavily" in response.json()["detail"]


def test_checkpoints_report_503_without_database(monkeypatch):
    from app import main
    from app.config import Settings

    monkeypatch.setattr(main, "settings", Settings(_env_file=None, database_url=None))
    response = client.post("/api/planner/checkpoints", json={"thread_id": "trip-1", "state": {"day": 1}})
    assert response.status_code == 503
    assert client.get("/api/planner/checkpoints/trip-1").status_code == 503


def test_destination_reverse_endpoint(monkeypatch):
    from app import geo

    async def mocked_reverse(latitude, longitude, _settings):
        assert (latitude, longitude) == (26.91, 75.79)
        return {"provider": "OpenStreetMap Nominatim", "name": "Jaipur", "label": "Jaipur, India", "latitude": latitude, "longitude": longitude, "address": {"city": "Jaipur"}}

    monkeypatch.setattr(geo, "reverse_geocode", mocked_reverse)
    response = client.get("/api/destinations/reverse", params={"latitude": 26.91, "longitude": 75.79})
    assert response.status_code == 200
    assert response.json()["name"] == "Jaipur"
