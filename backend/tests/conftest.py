import pytest

from app import geo, places, weather


@pytest.fixture(autouse=True)
def clear_provider_caches():
    geo.clear_caches()
    places.clear_cache()
    weather.clear_cache()
    yield
    geo.clear_caches()
    places.clear_cache()
    weather.clear_cache()
