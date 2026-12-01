"""Which stages each deal reached, where each stage's value stopped, and the funnel agreeing with
the reached and stopped_at filters (D8, API-7, SCR-24)."""

import pytest

from backend.tests.conftest import make_deal, make_org

FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]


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


def stopped_at(client, stage: str, outcome: str) -> list[str]:
    """Names of the deals the Deals filter lists as stopped at the stage, still open or lost."""
    stages = OPEN_STAGES if outcome == "open" else ["lost"]
    query = "&".join(f"stage={s}" for s in stages)
    page = client.get(f"/api/deals?{query}&stopped_at={stage}&page_size=100").json()
    return sorted(d["name"] for d in page["items"])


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


def make_five_deals(client, org_id: int) -> None:
    """One deal for each way a deal can end up in the funnel."""
    make_deal(client, org_id, "Waiting in New", value_usd=10_000)
    make_deal(client, org_id, "Waiting in Qualified", value_usd=20_000, stage="qualified")
    went_back = make_deal(client, org_id, "Went back", value_usd=40_000)
    walk(client, went_back, "qualified", "negotiation", "qualified")
    lost = make_deal(client, org_id, "Lost at Proposal", value_usd=80_000)
    walk(client, lost, "proposal", "lost")
    make_deal(client, org_id, "Won", value_usd=160_000, stage="won")


def test_each_stage_splits_into_moved_on_still_open_and_lost(empty_client, org) -> None:
    make_five_deals(empty_client, org["id"])

    funnel = empty_client.get("/api/dashboard").json()["funnel"]

    def figures(stage: str, reached: tuple, open_here: tuple, lost_here: tuple) -> dict:
        def part(value_usd: int, count: int) -> dict:
            return {"value_usd": value_usd, "count": count}

        return {
            "stage": stage,
            **part(*reached),
            "open_here": part(*open_here),
            "lost_here": part(*lost_here),
        }

    # Stage, reached, still open there, lost there; each as (value, count). A deal that went back
    # counts as open at the furthest stage it reached.
    assert funnel == [
        figures("new", (310_000, 5), (10_000, 1), (0, 0)),
        figures("qualified", (300_000, 4), (20_000, 1), (0, 0)),
        figures("proposal", (280_000, 3), (0, 0), (80_000, 1)),
        figures("negotiation", (200_000, 2), (40_000, 1), (0, 0)),
        figures("won", (160_000, 1), (0, 0), (0, 0)),
    ]


def test_the_stopped_at_filter_lists_each_part(empty_client, org) -> None:
    make_five_deals(empty_client, org["id"])

    assert stopped_at(empty_client, "new", "open") == ["Waiting in New"]
    assert stopped_at(empty_client, "qualified", "open") == ["Waiting in Qualified"]
    assert stopped_at(empty_client, "proposal", "lost") == ["Lost at Proposal"]
    assert stopped_at(empty_client, "negotiation", "open") == ["Went back"]
    assert stopped_at(empty_client, "negotiation", "lost") == []
    assert empty_client.get("/api/deals?stopped_at=won").status_code == 422


def test_the_filters_count_the_same_deals_as_the_funnel_for_every_stage(client) -> None:
    deal = client.get("/api/deals?q=widebody").json()["items"][0]
    walk(client, {"id": deal["id"]}, "negotiation", "lost")

    funnel = client.get("/api/dashboard").json()["funnel"]

    for stage, after in zip(funnel, funnel[1:], strict=False):
        name = stage["stage"]
        for outcome in ("open", "lost"):
            listed = len(stopped_at(client, name, outcome))
            assert listed == stage[f"{outcome}_here"]["count"], (name, outcome)
        # Every dollar that reached a stage moved on, is still open there, or was lost there.
        stopped = stage["open_here"]["value_usd"] + stage["lost_here"]["value_usd"]
        assert after["value_usd"] + stopped == stage["value_usd"], name
