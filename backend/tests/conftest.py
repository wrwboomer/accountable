"""Each test gets its own temporary database and a fixed "today", so tests never touch real data."""

from collections.abc import Iterator

import pytest
import sqlalchemy as sa
from fastapi.testclient import TestClient

from backend import db
from backend.main import create_app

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
    return client.app.state.engine


def count(client: TestClient, table: sa.Table) -> int:
    with engine_of(client).connect() as conn:
        return conn.execute(sa.select(sa.func.count()).select_from(table)).scalar_one()
