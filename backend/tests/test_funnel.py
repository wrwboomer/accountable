"""Which stages each deal reached, and the funnel agreeing with the reached filter (D8, API-7)."""

import pytest

from backend.tests.conftest import make_deal, make_org

FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]


def reached(client, deal_id: int) -> list[str]:
    """The funnel stages the deal counts toward, by the Deals filter."""
    return [
        stage
        for stage in FUNNEL_STAGES
        if deal_id
        in {
            d["id"] for d in client.get(f"/api/deals?reached={stage}&page_size=100").json()["items"]
        }
    ]


@pytest.fixture
def org(empty_client) -> dict:
    return make_org(empty_client)


def walk(client, deal: dict, *stages: str) -> None:
    for stage in stages:
        response = client.patch(f"/api/deals/{deal['id']}", json={"stage": stage})
        assert response.status_code == 200


def test_an_open_deal_reaches_up_to_its_furthest_stage(empty_client, org) -> None:
    deal = make_deal(empty_client, org["id"])
    walk(empty_client, deal, "qualified", "negotiation", "qualified")
    assert reached(empty_client, deal["id"]) == ["new", "qualified", "proposal", "negotiation"]


def test_a_skipped_stage_still_counts(empty_client, org) -> None:
    deal = make_deal(empty_client, org["id"])
    walk(empty_client, deal, "proposal")
    assert reached(empty_client, deal["id"]) == ["new", "qualified", "proposal"]


def test_a_deal_created_past_new_reaches_its_stage(empty_client, org) -> None:
    deal = make_deal(empty_client, org["id"], stage="qualified")
    assert reached(empty_client, deal["id"]) == ["new", "qualified"]


def test_a_won_deal_reaches_every_stage(empty_client, org) -> None:
    deal = make_deal(empty_client, org["id"], stage="won")
    assert reached(empty_client, deal["id"]) == FUNNEL_STAGES


def test_a_lost_deal_reaches_its_furthest_open_stage(empty_client, org) -> None:
    deal = make_deal(empty_client, org["id"])
    walk(empty_client, deal, "proposal", "lost")
    assert reached(empty_client, deal["id"]) == ["new", "qualified", "proposal"]
    created_lost = make_deal(empty_client, org["id"], "Created lost", stage="lost")
    assert reached(empty_client, created_lost["id"]) == []


def test_a_reopened_deal_doesnt_count_as_won(empty_client, org) -> None:
    deal = make_deal(empty_client, org["id"])
    walk(empty_client, deal, "negotiation", "won", "proposal")
    assert reached(empty_client, deal["id"]) == ["new", "qualified", "proposal", "negotiation"]


def test_only_deals_open_now_or_closed_in_the_past_12_months(empty_client, org) -> None:
    old_won = make_deal(empty_client, org["id"], "Old", stage="won", close_date="2025-11-30")
    recent_won = make_deal(empty_client, org["id"], "Recent", stage="won", close_date="2025-12-01")
    old_open = make_deal(empty_client, org["id"], "Late open", close_date="2024-01-01")
    assert reached(empty_client, old_won["id"]) == []
    assert reached(empty_client, recent_won["id"]) == FUNNEL_STAGES
    assert reached(empty_client, old_open["id"]) == ["new"]


def test_the_filter_count_equals_the_funnel_count_for_every_stage(client) -> None:
    deal = client.get("/api/deals?q=widebody").json()["items"][0]
    walk(client, {"id": deal["id"]}, "negotiation", "lost")

    funnel = client.get("/api/dashboard").json()["funnel"]

    for stage in funnel:
        listed = client.get(f"/api/deals?reached={stage['stage']}").json()["total"]
        assert listed == stage["count"], stage["stage"]
    values = [stage["value_usd"] for stage in funnel]
    assert values == sorted(values, reverse=True)
