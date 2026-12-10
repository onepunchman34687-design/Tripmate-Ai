import pytest

from app import geo, places, weather
from app.config import Settings


class FakeResponse:
    def __init__(self, payload):
        self.payload = payload

    def raise_for_status(self):
        return None

    def json(self):
        return self.payload


class FakeClient:
    def __init__(self, payload, requests):
        self.payload = payload
        self.requests = requests

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return None

    async def get(self, url, **kwargs):
        self.requests.append(("GET", url, kwargs))
        return FakeResponse(self.payload)

    async def post(self, url, **kwargs):
        self.requests.append(("POST", url, kwargs))
        return FakeResponse(self.payload)


@pytest.mark.anyio
async def test_nominatim_filters_missing_and_invalid_coordinates(monkeypatch):
    requests = []
    monkeypatch.setattr(geo, "_last_nominatim_request", 0)
    monkeypatch.setattr(geo.httpx, "AsyncClient", lambda **_kwargs: FakeClient([
        {"name": "Jaipur", "display_name": "Jaipur, India", "lat": "26.91", "lon": "75.79"},
        {"name": "Unknown", "lat": None, "lon": "1"},
        {"name": "Invalid", "lat": "91", "lon": "2"},
    ], requests))
    result = await geo.search_places("Jaipur", Settings(_env_file=None, nominatim_user_agent="TripMateAI test contact"))
    assert len(result["results"]) == 1
    assert result["results"][0]["latitude"] == 26.91
    assert requests[0][2]["headers"]["User-Agent"] == "TripMateAI test contact"


@pytest.mark.anyio
async def test_osrm_route_converts_lat_lon_to_provider_lon_lat(monkeypatch):
    requests = []
    payload = {"code": "Ok", "routes": [{"distance": 10_000, "duration": 1_800, "geometry": {"type": "LineString", "coordinates": [[72.87, 19.07], [75.79, 26.91]]}}]}
    monkeypatch.setattr(geo.httpx, "AsyncClient", lambda **_kwargs: FakeClient(payload, requests))
    result = await geo.calculate_route([(19.07, 72.87), (26.91, 75.79)], "https://osrm.example/api")
    assert result["distance_meters"] == 10_000
    assert "https://osrm.example/api/route/v1/driving/72.87,19.07;75.79,26.91" in requests[0][1]


@pytest.mark.anyio
async def test_overpass_maps_named_places_to_coordinates(monkeypatch):
    requests = []
    payload = {"elements": [{"type": "way", "id": 123, "center": {"lat": 26.92, "lon": 75.82}, "tags": {"name": "City Palace", "tourism": "museum", "description": "City palace museum.", "addr:city": "Jaipur", "website": "https://example.org/palace", "image": "https://upload.wikimedia.org/palace.jpg"}}]}
    monkeypatch.setattr(places.httpx, "AsyncClient", lambda **_kwargs: FakeClient(payload, requests))
    result = await places.nearby_attractions(26.91, 75.79)
    assert result["results"][0]["name"] == "City Palace"
    assert result["results"][0]["latitude"] == 26.92
    assert result["results"][0]["category"] == "museum"
    assert result["results"][0]["kind"] == "attraction"
    assert result["results"][0]["address"] == "Jaipur"
    assert result["results"][0]["website"] == "https://example.org/palace"
    assert result["results"][0]["image_url"] == "https://upload.wikimedia.org/palace.jpg"
    assert result["results"][0]["osm_url"] == "https://www.openstreetmap.org/way/123"
    assert "OpenStreetMap" in requests[0][2]["headers"]["User-Agent"]


@pytest.mark.anyio
async def test_open_meteo_returns_current_and_daily_forecasts(monkeypatch):
    requests = []
    payload = {"latitude": 18.5, "longitude": 73.8, "timezone": "Asia/Kolkata", "current": {"time": "2026-12-09T12:00", "temperature_2m": 27}, "daily": {"time": ["2026-12-10"], "temperature_2m_max": [29]}}
    monkeypatch.setattr(weather.httpx, "AsyncClient", lambda **_kwargs: FakeClient(payload, requests))
    result = await weather.get_forecast(18.52, 73.85, base_url="https://weather.example/v1/forecast")
    assert result["current"]["temperature_2m"] == 27
    assert result["daily"]["temperature_2m_max"] == [29]
    assert requests[0][2]["params"]["latitude"] == 18.52
    assert requests[0][1] == "https://weather.example/v1/forecast"


@pytest.mark.anyio
async def test_nominatim_reverse_geocoding(monkeypatch):
    requests = []
    payload = {"name": "Jaipur", "display_name": "Jaipur, India", "lat": "26.91", "lon": "75.79", "address": {"city": "Jaipur"}}
    monkeypatch.setattr(geo, "_last_nominatim_request", 0)
    monkeypatch.setattr(geo.httpx, "AsyncClient", lambda **_kwargs: FakeClient(payload, requests))
    result = await geo.reverse_geocode(26.91, 75.79, Settings(_env_file=None))
    assert result["name"] == "Jaipur"
    assert result["address"]["city"] == "Jaipur"
    assert requests[0][1].endswith("/reverse")
