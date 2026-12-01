"""The database connection, and creating the database the first time the app starts."""

from pathlib import Path
from typing import Annotated

import sqlalchemy as sa
from fastapi import Depends, Request

from backend import sample_data, tables

SCHEMA_VERSION = "1"


def make_engine(path: Path) -> sa.Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = sa.create_engine(f"sqlite:///{path}")

    # SQLite-specific settings live here and nowhere else (checked by test_portability.py).
    @sa.event.listens_for(engine, "connect")
    def _configure(dbapi_connection, _record) -> None:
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
