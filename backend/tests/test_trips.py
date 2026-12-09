from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def itinerary_payload(day_number: int = 1) -> dict:
    return {
        "day_number": day_number,
        "title": "Old town walk",
        "activities": [
            {
                "time_of_day": "morning",
                "title": "Market walk",
                "description": "Walk through a public market and check opening hours first.",
                "duration_minutes": 60,
            }
        ],
        "food_recommendations": [{"dish": "Local thali", "description": "Try a regional meal and check dietary needs."}],
        "travel_suggestion": "Confirm local transport options before you travel.",
    }


def valid_trip(**overrides) -> dict:
    payload = {
        "id": "11111111-1111-1111-1111-111111111111",
        "from": "Pune",
        "destination": "Goa",
        "start": "2027-01-10",
        "end": "2027-01-13",
        "travellers": 2,
        "budget": 30000,
        "currency": "INR",
        "style": "Balanced",
        "interests": ["food", "culture"],
        "itinerary": {
            "destination": "Goa",
            "overview": "A relaxed three-day plan with suggestions to verify before travel.",
            "duration_days": 3,
            "days": [itinerary_payload(day) for day in range(1, 4)],
            "travel_suggestions": ["Check local guidance before travel."],
        },
        "destination_coords": {"name": "Goa", "label": "Goa, India", "latitude": 15.3, "longitude": 74.1},
        "origin_coords": {"name": "Pune", "label": "Pune, India", "latitude": 18.52, "longitude": 73.85},
    }
    payload.update(overrides)
    return payload


def test_saved_trip_payload_round_trips_with_itinerary():
    response = client.post("/api/trips/validate", json=valid_trip())
    assert response.status_code == 200
    data = response.json()["trip_data"]
    assert data["from"] == "Pune"
    assert data["destination_coords"]["latitude"] == 15.3
    assert data["itinerary"]["days"][2]["day_number"] == 3
    assert data["itinerary"]["days"][0]["activities"][0]["title"] == "Market walk"
    assert data["destination"] == "Goa"


def test_saved_trip_rejects_mismatched_itinerary_day_count():
    payload = valid_trip()
    payload["itinerary"]["days"] = payload["itinerary"]["days"][:2]
    response = client.post("/api/trips/validate", json=payload)
    assert response.status_code == 422


def test_saved_trip_rejects_invalid_coordinates():
    payload = valid_trip(destination_coords={"name": "Goa", "latitude": 120, "longitude": 74.1})
    response = client.post("/api/trips/validate", json=payload)
    assert response.status_code == 422


def test_saved_trip_rejects_traveller_and_budget_limits():
    assert client.post("/api/trips/validate", json=valid_trip(travellers=0)).status_code == 422
    assert client.post("/api/trips/validate", json=valid_trip(travellers=31)).status_code == 422
    assert client.post("/api/trips/validate", json=valid_trip(budget=0)).status_code == 422
    assert client.post("/api/trips/validate", json=valid_trip(currency="JPY")).status_code == 422


def test_saved_trip_keeps_legacy_unknown_fields():
    payload = valid_trip(created="2026-12-09T00:00:00Z", custom={"a": 1})
    response = client.post("/api/trips/validate", json=payload)
    assert response.status_code == 200
    data = response.json()["trip_data"]
    assert data["created"] == "2026-12-09T00:00:00Z"
    assert data["custom"] == {"a": 1}
