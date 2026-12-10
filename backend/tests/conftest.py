import pytest

from app import geo, photos, places, weather


@pytest.fixture(autouse=True)
def clear_provider_caches():
    geo.clear_caches()
    photos.clear_cache()
    places.clear_cache()
    weather.clear_cache()
    yield
    geo.clear_caches()
    photos.clear_cache()
    places.clear_cache()
    weather.clear_cache()
