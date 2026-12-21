"""Tavily travel and hotel research."""

import logging

import httpx

from .config import Settings

logger = logging.getLogger(__name__)


class ResearchServiceError(Exception):
    pass


async def research_travel(settings: Settings, query: str, *, max_results: int = 5, api_key: str | None = None) -> dict:
    key = (api_key or settings.tavily_api_key or "").strip()
    if not key:
        raise ResearchServiceError("Tavily API key is not configured")
    query = " ".join(query.split())
    if len(query) < 3:
        raise ResearchServiceError("Research query is too short")

    payload = {
        "api_key": key,
        "query": query,
        "search_depth": "basic",
        "include_answer": True,
        "max_results": max(1, min(max_results, 10)),
    }
    try:
        async with httpx.AsyncClient(timeout=settings.research_timeout_seconds) as client:
            response = await client.post(f"{settings.tavily_base_url.rstrip('/')}/search", json=payload)
        response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        logger.warning("Tavily returned HTTP %s", exc.response.status_code)
        raise ResearchServiceError("Tavily rejected the research request. Check the API key and plan limits.") from exc
    except (httpx.TimeoutException, httpx.NetworkError) as exc:
        raise ResearchServiceError("Tavily did not answer. Try again later.") from exc

    try:
        body = response.json()
    except ValueError as exc:
        raise ResearchServiceError("Tavily returned a non-JSON response") from exc

    results = [
        {
            "title": item.get("title"),
            "url": item.get("url"),
            "content": item.get("content"),
            "score": item.get("score"),
        }
        for item in body.get("results", [])
    ]
    return {
        "provider": "Tavily",
        "query": query,
        "answer": body.get("answer"),
        "results": results,
        "live_inventory": False,
        "prices_available": False,
        "message": "Web research from Tavily. Hotel names and details are not checked by TripMate.",
        "disclaimer": "Confirm current prices, availability, and policies on the hotel or booking site.",
    }
