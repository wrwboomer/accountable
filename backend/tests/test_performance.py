"""Response times with the large data set: 5,000 of each record (PF-1)."""

import statistics
import time

import pytest
from fastapi.testclient import TestClient

from backend import db, large_data
from backend.main import create_app
from backend.tests.conftest import engine_of

CALLS = 5
LIST_LIMIT_MS = 200
DASHBOARD_LIMIT_MS = 300
PIPELINE_LIMIT_MS = 500


@pytest.fixture(scope="module")
def large_client(tmp_path_factory):
    path = tmp_path_factory.mktemp("large") / "large.db"
    with TestClient(create_app(db_path=path)) as client:
        with engine_of(client).begin() as conn:
            db.clear_records(conn)
            large_data.load(conn)
        yield client


def median_ms(client: TestClient, path: str) -> float:
    timings = []
    for _ in range(CALLS):
        start = time.perf_counter()
        response = client.get(path)
        timings.append((time.perf_counter() - start) * 1000)
        assert response.status_code == 200, response.text
    return statistics.median(timings)


LIST_REQUESTS = [
    "/api/organizations",
    "/api/organizations?q=atlas",
    "/api/organizations?sort=open_pipeline_usd&dir=desc",
    "/api/organizations?sort=contact_count&page=100",
    "/api/contacts",
    "/api/contacts?q=chen&sort=organization_name",
    "/api/contacts?status=customer&sort=status&dir=desc",
    "/api/deals",
    "/api/deals?q=fleet&sort=expected_revenue_usd&dir=desc",
    "/api/deals?stage=won&close_from=2026-01-01&close_to=2026-06-30",
    "/api/deals?reached=proposal&sort=close_date",
    "/api/deals?sort=contact_name&page=150",
    "/api/organizations/42/timeline",
    "/api/contacts/42/timeline",
    "/api/deals/42/timeline",
]


@pytest.mark.parametrize("path", LIST_REQUESTS)
def test_list_requests(large_client, path) -> None:
    assert median_ms(large_client, path) < LIST_LIMIT_MS


def test_dashboard(large_client) -> None:
    assert median_ms(large_client, "/api/dashboard") < DASHBOARD_LIMIT_MS


def test_pipeline(large_client) -> None:
    assert median_ms(large_client, "/api/pipeline") < PIPELINE_LIMIT_MS
