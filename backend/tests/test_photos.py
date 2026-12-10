import pytest

from app import photos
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


@pytest.fixture(autouse=True)
def clear():
    photos._cache.clear()
    yield
    photos._cache.clear()


@pytest.mark.anyio
async def test_destination_photos_maps_wikimedia_results_with_attribution(monkeypatch):
    requests = []
    payload = {"query": {"pages": {"1": {
        "title": "File:Jaipur Hawa Mahal.jpg",
        "descriptionurl": "https://commons.wikimedia.org/wiki/File:Jaipur_Hawa_Mahal.jpg",
        "imageinfo": [{"thumburl": "https://upload.wikimedia.org/thumb/jaipur.jpg", "url": "https://upload.wikimedia.org/jaipur.jpg"}],
    }}}}
    monkeypatch.setattr(photos.httpx, "AsyncClient", lambda **_kw: FakeClient(payload, requests))
    result = await photos.destination_photos("Jaipur", "Rajasthan, India", Settings(_env_file=None))
    assert result["provider"] == "Wikimedia Commons"
    assert result["results"][0]["is_general"] is True
    assert result["results"][0]["image_url"].startswith("https://upload.wikimedia.org")
    assert "Wikimedia Commons" in result["attribution"]


@pytest.mark.anyio
async def test_destination_photos_returns_neutral_fallback_when_no_results(monkeypatch):
    requests = []
    monkeypatch.setattr(photos.httpx, "AsyncClient", lambda **_kw: FakeClient({"query": {"pages": {}}}, requests))
    result = await photos.destination_photos("Nowhereville", "", Settings(_env_file=None))
    assert result["results"][0]["image_url"] is None
    assert result["results"][0]["is_general"] is True


@pytest.mark.anyio
async def test_destination_photos_returns_fallback_on_provider_failure(monkeypatch):
    class BrokenClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def get(self, *_args, **_kwargs):
            raise RuntimeError("boom")

    monkeypatch.setattr(photos.httpx, "AsyncClient", lambda **_kw: BrokenClient())
    result = await photos.destination_photos("Jaipur", "", Settings(_env_file=None))
    assert result["results"][0]["image_url"] is None
    assert "provider_error" in result
