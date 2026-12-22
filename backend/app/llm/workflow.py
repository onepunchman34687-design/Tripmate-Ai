"""LangGraph workflow for TripMate itinerary generation.

The graph keeps the existing Groq and Vertex providers as worker nodes and
adds one orchestration layer around them. Results are unchanged; the graph only
coordinates the existing itinerary service.
"""

from typing import Any, TypedDict

from langgraph.graph import END, StateGraph


class ItineraryState(TypedDict):
    trip: Any
    providers: list[Any]
    focus_day: int | None
    result: dict[str, Any] | None


async def generate_node(state: ItineraryState) -> dict[str, Any]:
    from .service import ItineraryService

    service = ItineraryService(state["providers"])
    result = await service.generate(state["trip"], focus_day=state["focus_day"])
    return {"result": result}


def build_itinerary_graph():
    graph = StateGraph(ItineraryState)
    graph.add_node("generate", generate_node)
    graph.set_entry_point("generate")
    graph.add_edge("generate", END)
    return graph.compile()


_GRAPH = build_itinerary_graph()


async def run_itinerary_graph(
    providers: list[Any],
    trip: Any,
    *,
    focus_day: int | None = None,
) -> dict[str, Any]:
    graph = _GRAPH
    state = await graph.ainvoke(
        {
            "trip": trip,
            "providers": providers,
            "focus_day": focus_day,
            "result": None,
        }
    )
    if not state.get("result"):
        raise RuntimeError("Itinerary workflow did not return a result")
    return state["result"]