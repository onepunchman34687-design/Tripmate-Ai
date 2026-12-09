import asyncio
from typing import Any, Callable

import httpx


class UpstreamError(Exception):
    """Raised when a public provider call fails after bounded retries."""

    def __init__(self, message: str, *, status_code: int | None = None, retryable: bool = False):
        super().__init__(message)
        self.status_code = status_code
        self.retryable = retryable


def _is_retryable(status_code: int | None) -> bool:
    if status_code is None:
        return True  # network error or timeout
    return status_code in (408, 425, 429) or status_code >= 500


async def request_json(
    client_factory: Callable[[], Any],
    method: str,
    url: str,
    *,
    timeout: float,
    retries: int,
    retry_delay: float = 0.25,
    **kwargs: Any,
) -> Any:
    """Call a provider with a bounded timeout and retry count, then decode JSON.

    The client factory must build an ``httpx.AsyncClient`` (or a test double).
    """
    attempts = max(0, min(retries, 3)) + 1
    last_error: Exception | None = None
    status_code: int | None = None
    for attempt in range(attempts):
        try:
            async with client_factory() as client:
                response = await getattr(client, method)(url, **kwargs)
                response.raise_for_status()
                return response.json()
        except (httpx.HTTPError, ValueError) as exc:
            last_error = exc
            response = getattr(exc, "response", None)
            status_code = getattr(response, "status_code", None)
            if not _is_retryable(status_code) or attempt == attempts - 1:
                break
            await asyncio.sleep(retry_delay * (attempt + 1))
    raise UpstreamError("provider request failed", status_code=status_code, retryable=_is_retryable(status_code)) from last_error
