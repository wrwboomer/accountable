"""Start fresh, first start and restarts (spec BR-10, RUN-4, DM-7)."""

from datetime import UTC, datetime

import sqlalchemy as sa
from fastapi.testclient import TestClient

from backend.main import create_app
from backend.tables import RECORD_TABLES, app_meta, organizations
from backend.tests.conftest import count, engine_of


def test_a_new_database_gets_the_sample_data(client) -> None:
    assert count(client, organizations) == 15
    assert count(client, app_meta) == 1


START_FRESH = {"confirm": True}


def test_start_fresh_empties_every_record_table_and_keeps_app_meta(client) -> None:
    response = client.post("/api/data/clear", json=START_FRESH)

    assert response.status_code == 204
    assert [count(client, table) for table in RECORD_TABLES] == [0] * len(RECORD_TABLES)
    assert count(client, app_meta) == 1


def test_start_fresh_only_runs_with_a_json_confirmation(client) -> None:
    """A page on another site can make the browser send a plain form post here without asking,
    but not a JSON body. Requiring one keeps other sites from emptying the app."""
    form = {"Content-Type": "application/x-www-form-urlencoded"}
    cross_site_posts = [
        {},
        {"content": "confirm=true", "headers": form},
        {"content": '{"confirm": true}', "headers": {"Content-Type": "text/plain"}},
    ]
    for post in cross_site_posts:
        assert client.post("/api/data/clear", **post).status_code == 422
    assert client.post("/api/data/clear", json={"confirm": False}).status_code == 422
    assert count(client, organizations) == 15


def test_a_restart_after_start_fresh_stays_empty(client) -> None:
    client.post("/api/data/clear", json=START_FRESH)

    with TestClient(create_app()) as restarted:
        assert count(restarted, organizations) == 0


def test_data_written_by_one_app_is_there_for_the_next(client) -> None:
    stamp = datetime.now(UTC)
    with engine_of(client).begin() as conn:
        conn.execute(
            organizations.insert().values(
                name="Kept Through Restart", created_at=stamp, updated_at=stamp
            )
        )

    with TestClient(create_app()) as restarted, engine_of(restarted).connect() as conn:
        names = conn.execute(sa.select(organizations.c.name)).scalars().all()
    assert "Kept Through Restart" in names
    assert len(names) == 16


def test_foreign_keys_are_on(client) -> None:
    with engine_of(client).connect() as conn:
        assert conn.execute(sa.text("PRAGMA foreign_keys")).scalar_one() == 1
