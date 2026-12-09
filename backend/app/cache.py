import time
from typing import Any


class TTLCache:
    """Small in-process cache. Use only for read-only provider responses."""

    def __init__(self, ttl_seconds: int):
        self.ttl_seconds = max(0, ttl_seconds)
        self._values: dict[str, tuple[float, Any]] = {}

    def get(self, key: str) -> Any | None:
        if self.ttl_seconds <= 0:
            return None
        item = self._values.get(key)
        if item is None:
            return None
        expires_at, value = item
        if expires_at <= time.monotonic():
            self._values.pop(key, None)
            return None
        return value

    def set(self, key: str, value: Any) -> None:
        if self.ttl_seconds <= 0:
            return
        self._values[key] = (time.monotonic() + self.ttl_seconds, value)

    def clear(self) -> None:
        self._values.clear()
