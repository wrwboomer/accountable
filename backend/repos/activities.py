"""Reads and writes for activities."""

import sqlalchemy as sa

from backend import config, records
from backend.tables import activities


def get(conn: sa.Connection, activity_id: int) -> dict | None:
    row = (
        conn.execute(sa.select(activities).where(activities.c.id == activity_id)).mappings().first()
    )
    return dict(row) if row else None


def create(conn: sa.Connection, values: dict) -> int:
    if values.get("follow_up_date") is None:
        values["follow_up_done"] = False
    now = config.now()
    result = conn.execute(activities.insert().values(**values, created_at=now, updated_at=now))
    return records.new_id(result)


def update(conn: sa.Connection, activity_id: int, values: dict) -> None:
    """Removing the follow-up date also clears done (spec BR-7)."""
    current = records.found(get(conn, activity_id))
    follow_up_date = values.get("follow_up_date", current["follow_up_date"])
    if follow_up_date is None:
        values["follow_up_done"] = False
    conn.execute(
        activities.update()
        .where(activities.c.id == activity_id)
        .values(**values, updated_at=config.now())
    )


def delete(conn: sa.Connection, activity_id: int) -> None:
    conn.execute(activities.delete().where(activities.c.id == activity_id))
