import pytest
from fastapi.testclient import TestClient

from app.llm.base import ItineraryProposal
from app.llm.service import ItineraryService
from app.llm.workflow import build_itinerary_graph, run_itinerary_graph
from app.main import app


class FakeProvider:
    name = "Mock"

    async def generate(self, trip, *, focus_day=None):
        proposal = {
            "destination": trip.destination,
            "overview": "Workflow test itinerary for a short Goa trip.",
            "duration_days": 2,
            "days": [
                {
                    "day_number": 1,
                    "title": "Day 1",
                    "activities": [{"time_of_day": "morning", "title": "Walk", "description": "Take a walk around town.", "duration_minutes": 30}],
                    "food_recommendations": [{"dish": "Meal", "description": "Try a local meal."}],
                    "travel_suggestion": "Use local transport options.",
                },
                {
                    "day_number": 2,
                    "title": "Day 2",
                    "activities": [{"time_of_day": "morning", "title": "Visit", "description": "Visit a local landmark.", "duration_minutes": 45}],
                    "food_recommendations": [{"dish": "Dish", "description": "Try a regional dish."}],
                    "travel_suggestion": "Check local conditions.",
                },
            ],
            "travel_suggestions": ["Stay flexible."],
        }
        return "mock-model", ItineraryProposal.model_validate(proposal)


@pytest.mark.anyio
async def test_langgraph_workflow_runs_provider():
    from app.schemas import TripRequest

    trip = TripRequest(origin="Pune", destination="Goa", budget=12000, travellers=2, style="Balanced")
    result = await run_itinerary_graph([FakeProvider()], trip)
    assert result["provider"] == "Mock"
    assert len(result["days"]) == 2


def test_langgraph_graph_has_generate_node():
    graph = build_itinerary_graph()
    assert "generate" in graph.nodes


def test_plan_route_returns_html():
    client = TestClient(app)
    response = client.get("/plan")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "TripMate AI" in response.text