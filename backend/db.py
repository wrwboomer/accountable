"""The database connection, and creating the database the first time the app starts."""

import sqlite3
from pathlib import Path
from typing import Annotated

import sqlalchemy as sa
from fastapi import Depends, Request
from sqlalchemy import event

from backend import sample_data, tables

SCHEMA_VERSION = "1"


def make_engine(path: Path) -> sa.Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = sa.create_engine(f"sqlite:///{path}")

    # SQLite-specific settings live here and nowhere else (checked by test_portability.py).
    @event.listens_for(engine, "connect")
    def _configure(dbapi_connection: sqlite3.Connection, _record: object) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA journal_mode = WAL")
        cursor.execute("PRAGMA busy_timeout = 10000")
        cursor.close()

    return engine


def is_new(conn: sa.Connection) -> bool:
    return not sa.inspect(conn).has_table("app_meta")


def create_schema(conn: sa.Connection) -> None:
    tables.metadata.create_all(conn)
    if conn.execute(sa.select(tables.app_meta.c.key)).first() is None:
        conn.execute(tables.app_meta.insert(), {"key": "schema_version", "value": SCHEMA_VERSION})


def clear_records(conn: sa.Connection) -> None:
    """Empties every record table and the changes table. app_meta stays."""
    for table in tables.RECORD_TABLES:
        conn.execute(table.delete())


def init_db(engine: sa.Engine) -> None:
    """Creates the tables and loads the sample data, only for a new database."""
    with engine.begin() as conn:
        if is_new(conn):
            create_schema(conn)
            sample_data.load(conn)


def get_engine(request: Request) -> sa.Engine:
    return request.app.state.engine


# Routes take the engine as `engine: EngineDep` and open one transaction per action.
EngineDep = Annotated[sa.Engine, Depends(get_engine)]


def fetch_page(
    conn: sa.Connection, query: sa.Select, order_by: list, page: int, page_size: int
) -> dict:
    """Runs a list query one page at a time: {items, total, page, page_size}."""
    total = conn.execute(sa.select(sa.func.count()).select_from(query.subquery())).scalar_one()
    rows = conn.execute(
        query.order_by(*order_by).limit(page_size).offset((page - 1) * page_size)
    ).mappings()
    return {"items": [dict(r) for r in rows], "total": total, "page": page, "page_size": page_size}


def text_order(column: sa.ColumnElement, descending: bool) -> sa.ColumnElement:
    """Text sorts ignore case, and empty values go last either way."""
    key = sa.func.lower(column)
    return (key.desc() if descending else key.asc()).nulls_last()


def value_order(column: sa.ColumnElement, descending: bool) -> sa.ColumnElement:
    return (column.desc() if descending else column.asc()).nulls_last()


def search_filter(q: str | None, *columns: sa.ColumnElement) -> sa.ColumnElement | None:
    """Case-insensitive "contains" across the given columns."""
    q = (q or "").strip()
    if not q:
        return None
    return sa.or_(*(column.icontains(q, autoescape=True) for column in columns))
