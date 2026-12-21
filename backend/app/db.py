"""PostgreSQL storage for saved trips and planner checkpoints.

The module imports psycopg lazily so the API can still start without the
optional driver. Every function fails with ``DatabaseUnavailable`` when the
database is not configured or cannot be reached.
"""

import json
import logging
import threading
import uuid
from datetime import date
from typing import Any

from .config import Settings

logger = logging.getLogger(__name__)

SCHEMA_STATEMENTS = (
    """
    CREATE TABLE IF NOT EXISTS trips (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        origin TEXT NOT NULL,
        destination TEXT NOT NULL,
        start_date DATE,
        end_date DATE,
        travellers INTEGER NOT NULL DEFAULT 1,
        budget NUMERIC(14, 2) NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'INR',
        travel_style TEXT NOT NULL DEFAULT 'Balanced',
        trip_data JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS planner_checkpoints (
        thread_id TEXT PRIMARY KEY,
        state JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
)

_schema_ready_url: str | None = None
_schema_lock = threading.Lock()


class DatabaseUnavailable(Exception):
    pass


def _connect(settings: Settings):
    if not settings.database_url:
        raise DatabaseUnavailable("DATABASE_URL is not configured")
    try:
        import psycopg
        from psycopg.rows import dict_row
    except ImportError as exc:  # pragma: no cover - depends on local install
        raise DatabaseUnavailable("psycopg is not installed") from exc
    try:
        return psycopg.connect(settings.database_url, connect_timeout=5, row_factory=dict_row)
    except Exception as exc:
        logger.warning("PostgreSQL connection failed: %s", exc)
        raise DatabaseUnavailable("PostgreSQL is not reachable") from exc


def ensure_schema(settings: Settings) -> None:
    global _schema_ready_url
    if _schema_ready_url == settings.database_url:
        return
    with _schema_lock:
        if _schema_ready_url == settings.database_url:
            return
        with _connect(settings) as connection, connection.cursor() as cursor:
            for statement in SCHEMA_STATEMENTS:
                cursor.execute(statement)
            connection.commit()
        _schema_ready_url = settings.database_url


def _parse_date(value: str) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def list_trips(settings: Settings) -> list[dict[str, Any]]:
    ensure_schema(settings)
    with _connect(settings) as connection, connection.cursor() as cursor:
        cursor.execute("SELECT id, created_at, trip_data FROM trips ORDER BY updated_at DESC")
        rows = cursor.fetchall()
    return [
        {
            "id": row["id"],
            "created_at": row["created_at"].isoformat(),
            "trip_data": row["trip_data"],
        }
        for row in rows
    ]


def upsert_trip(settings: Settings, payload: dict[str, Any]) -> dict[str, Any]:
    ensure_schema(settings)
    trip_id = payload.get("id") or str(uuid.uuid4())
    trip_data = {**payload, "id": trip_id}
    with _connect(settings) as connection, connection.cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO trips (
                id, title, origin, destination, start_date, end_date,
                travellers, budget, currency, travel_style, trip_data
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
            ON CONFLICT (id) DO UPDATE SET
                title = EXCLUDED.title,
                origin = EXCLUDED.origin,
                destination = EXCLUDED.destination,
                start_date = EXCLUDED.start_date,
                end_date = EXCLUDED.end_date,
                travellers = EXCLUDED.travellers,
                budget = EXCLUDED.budget,
                currency = EXCLUDED.currency,
                travel_style = EXCLUDED.travel_style,
                trip_data = EXCLUDED.trip_data,
                updated_at = NOW()
            RETURNING id, created_at, trip_data
            """,
            (
                trip_id,
                trip_data.get("destination") or "Trip",
                trip_data.get("from") or "",
                trip_data.get("destination") or "",
                _parse_date(trip_data.get("start") or ""),
                _parse_date(trip_data.get("end") or ""),
                trip_data.get("travellers") or 1,
                trip_data.get("budget") or 0,
                trip_data.get("currency") or "INR",
                trip_data.get("style") or "Balanced",
                json.dumps(trip_data),
            ),
        )
        row = cursor.fetchone()
        connection.commit()
    if not row:
        raise DatabaseUnavailable("PostgreSQL did not return the saved trip")
    return {
        "id": row["id"],
        "created_at": row["created_at"].isoformat(),
        "trip_data": row["trip_data"],
    }


def delete_trip(settings: Settings, trip_id: str) -> bool:
    ensure_schema(settings)
    with _connect(settings) as connection, connection.cursor() as cursor:
        cursor.execute("DELETE FROM trips WHERE id = %s", (trip_id,))
        deleted = cursor.rowcount > 0
        connection.commit()
    return deleted


def save_checkpoint(settings: Settings, thread_id: str, state: dict[str, Any]) -> dict[str, Any]:
    ensure_schema(settings)
    with _connect(settings) as connection, connection.cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO planner_checkpoints (thread_id, state)
            VALUES (%s, %s::jsonb)
            ON CONFLICT (thread_id) DO UPDATE SET state = EXCLUDED.state, updated_at = NOW()
            RETURNING thread_id, state, updated_at
            """,
            (thread_id, json.dumps(state)),
        )
        row = cursor.fetchone()
        connection.commit()
    if not row:
        raise DatabaseUnavailable("PostgreSQL did not return the checkpoint")
    return {
        "thread_id": row["thread_id"],
        "state": row["state"],
        "updated_at": row["updated_at"].isoformat(),
    }


def get_checkpoint(settings: Settings, thread_id: str) -> dict[str, Any] | None:
    ensure_schema(settings)
    with _connect(settings) as connection, connection.cursor() as cursor:
        cursor.execute(
            "SELECT thread_id, state, updated_at FROM planner_checkpoints WHERE thread_id = %s",
            (thread_id,),
        )
        row = cursor.fetchone()
    if not row:
        return None
    return {
        "thread_id": row["thread_id"],
        "state": row["state"],
        "updated_at": row["updated_at"].isoformat(),
    }
