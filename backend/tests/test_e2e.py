import httpx
import pytest
from fastapi.testclient import TestClient

from app.llm.base import ItineraryProposal
from app.main import app


class FakeProvider:
    name = "Mock"

    async def generate(self, trip, *, focus_day=None):
        proposal = {
            "destination": trip.destination,
            "overview": "End-to-end test itinerary.",
            "duration_days": 2,
            "days": [
                {
                    "day_number": 1,
                    "title": "Day 1",
                    "activities": [{"time_of_day": "morning", "title": "Walk", "description": "Walk around town.", "duration_minutes": 60}],
                    "food_recommendations": [{"dish": "Local meal", "description": "Try a local meal."}],
                    "travel_suggestion": "Use local transport.",
                },
                {
                    "day_number": 2,
                    "title": "Day 2",
                    "activities": [{"time_of_day": "morning", "title": "Visit", "description": "Visit a landmark.", "duration_minutes": 90}],
                    "food_recommendations": [{"dish": "Regional dish", "description": "Try a regional dish."}],
                    "travel_suggestion": "Check local conditions.",
                },
            ],
            "travel_suggestions": ["Keep plans flexible."],
        }
        return "mock-model", ItineraryProposal.model_validate(proposal)


@pytest.fixture
def client(monkeypatch):
    import app.llm.service as service

    monkeypatch.setattr(service, "configured_providers", lambda *args, **kwargs: [FakeProvider()])
    return TestClient(app)


def test_planner_flow_end_to_end(client):
    health = client.get("/api/health")
    assert health.status_code == 200

    budget = client.post(
        "/api/budget/estimate",
        json={
            "days": 2,
            "travellers": 2,
            "budget": 20000,
            "currency": "INR",
            "style": "Balanced",
        },
    )
    assert budget.status_code == 200
    assert budget.json()["estimate_quality"] == "rough"

    itinerary = client.post(
        "/api/planner/itineraries",
        json={
            "origin": "Pune",
            "destination": "Goa",
            "start_date": "2027-01-10",
            "end_date": "2027-01-11",
            "travellers": 2,
            "budget": 20000,
            "currency": "INR",
            "style": "Balanced",
            "interests": ["food"],
        },
    )
    assert itinerary.status_code == 200
    body = itinerary.json()
    assert body["provider"] == "Mock"
    assert len(body["days"]) == 2
    assert body["estimated_total"] > 0

    checkpoint = client.post(
        "/api/planner/checkpoints",
        json={"thread_id": "e2e-thread", "state": {"origin": "Pune", "destination": "Goa"}},
    )
    assert checkpoint.status_code in (200, 503)

    if checkpoint.status_code == 200:
        restored = client.get("/api/planner/checkpoints/e2e-thread")
        assert restored.status_code == 200
        assert restored.json()["checkpoint"]["state"]["destination"] == "Goa"