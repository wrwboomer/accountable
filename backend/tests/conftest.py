"""Each test gets its own temporary database and a fixed "today", so tests never touch real data."""

from collections.abc import Iterator
from typing import cast

import pytest
import sqlalchemy as sa
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend import db
from backend.main import create_app
from backend.tables import changes

TODAY = "2026-11-30"


@pytest.fixture(autouse=True)
def isolated_settings(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)
    monkeypatch.delenv("ACCOUNTABLE_TEST_MODE", raising=False)


@pytest.fixture
def client() -> Iterator[TestClient]:
    """The app on a new database, which it fills with the sample data."""
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def empty_client(client: TestClient) -> TestClient:
    """The app on a database with no records."""
    with engine_of(client).begin() as conn:
        db.clear_records(conn)
    return client


def engine_of(client: TestClient) -> sa.Engine:
    return cast(FastAPI, client.app).state.engine


def count(client: TestClient, table: sa.Table) -> int:
    with engine_of(client).connect() as conn:
        return conn.execute(sa.select(sa.func.count()).select_from(table)).scalar_one()


# Helpers that create records through the API and return the response body.


def make_org(client: TestClient, name: str = "Acme Air", **fields) -> dict:
    response = client.post("/api/organizations", json={"name": name, **fields})
    assert response.status_code == 201, response.text
    return response.json()


def make_contact(client: TestClient, name: str = "Dana Whitfield", **fields) -> dict:
    response = client.post("/api/contacts", json={"name": name, **fields})
    assert response.status_code == 201, response.text
    return response.json()


def make_deal(client: TestClient, org_id: int, name: str = "Fleet study", **fields) -> dict:
    body = {"name": name, "organization_id": org_id, "value_usd": 100_000, **fields}
    response = client.post("/api/deals", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def make_activity(client: TestClient, **fields) -> dict:
    body = {
        "type": "call",
        "description": "Called",
        "occurred_at": "2026-11-30T15:00:00Z",
        **fields,
    }
    response = client.post("/api/activities", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def status_changes(client: TestClient, contact_id: int) -> list[tuple[str, str]]:
    with engine_of(client).connect() as conn:
        rows = conn.execute(
            sa.select(changes.c.from_value, changes.c.to_value)
            .where(changes.c.kind == "status", changes.c.contact_id == contact_id)
            .order_by(changes.c.id)
        ).all()
    return [tuple(r) for r in rows]


def stage_changes(client: TestClient, deal_id: int) -> list[tuple[str, str]]:
    with engine_of(client).connect() as conn:
        rows = conn.execute(
            sa.select(changes.c.from_value, changes.c.to_value)
            .where(changes.c.kind == "stage", changes.c.deal_id == deal_id)
            .order_by(changes.c.id)
        ).all()
    return [tuple(r) for r in rows]
