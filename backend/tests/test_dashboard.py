"""Every dashboard figure against a small hand-built data set (SCR-20 to SCR-26)."""

import pytest

from backend.tests.conftest import make_activity, make_contact, make_deal, make_org


@pytest.fixture
def figures(empty_client) -> dict:
    org = make_org(empty_client)
    contact = make_contact(empty_client, organization_id=org["id"])
    for name, stage, value, probability, close in [
        ("New one", "new", 100_000, None, "2026-12-20"),
        ("Proposal one", "proposal", 200_000, 40, "2027-01-10"),
        ("Proposal two", "proposal", 50_000, None, "2026-12-05"),
        ("Won in October", "won", 175_000, None, "2026-10-08"),
        ("Won in October too", "won", 25_000, None, "2026-10-21"),
        ("Won in March", "won", 60_000, None, "2026-03-15"),
        ("Won too long ago", "won", 999_000, None, "2025-11-30"),
        ("Lost in October", "lost", 105_000, None, "2026-10-02"),
    ]:
        make_deal(
            empty_client,
            org["id"],
            name,
            stage=stage,
            value_usd=value,
            probability_pct=probability,
            close_date=close,
        )
    for days_from_today, done in [
        (-21, False),
        (-1, False),
        (0, False),
        (7, False),
        (8, False),
        (-3, True),
    ]:
        day = 30 + days_from_today
        date = f"2026-11-{day:02d}" if day <= 30 else f"2026-12-{day - 30:02d}"
        make_activity(
            empty_client,
            contact_id=contact["id"],
            description=f"Due {days_from_today}",
            follow_up_date=date,
            follow_up_done=done,
        )
    return empty_client.get("/api/dashboard").json()


def test_band_figures(figures) -> None:
    assert figures["window"] == {"start": "2025-12-01", "end": "2026-11-30"}
    assert figures["revenue_won"] == {"value_usd": 260_000, "count": 3, "average_usd": 260_000 / 3}
    assert figures["open_pipeline"] == {
        "value_usd": 350_000,
        "count": 3,
        "expected_revenue_usd": 10_000 + 80_000 + 25_000,
    }
    assert figures["win_rate"] == {"won": 3, "lost": 1, "pct": 75.0}
    assert figures["lost"] == {"value_usd": 105_000, "count": 1}


def test_monthly_values_add_up_to_the_totals(figures) -> None:
    months = {m["month"]: m for m in figures["months"]}
    assert len(months) == 12 and figures["months"][0]["month"] == "2025-12"
    october = months["2026-10"]
    assert (october["won_value_usd"], october["won_count"]) == (200_000, 2)
    assert (october["lost_value_usd"], october["lost_count"]) == (105_000, 1)
    assert (october["start"], october["end"]) == ("2026-10-01", "2026-10-31")
    assert sum(m["won_value_usd"] for m in figures["months"]) == figures["revenue_won"]["value_usd"]
    assert sum(m["lost_count"] for m in figures["months"]) == figures["win_rate"]["lost"]


def test_open_pipeline_by_stage(figures) -> None:
    by_stage = {s["stage"]: s for s in figures["by_stage"]}
    assert list(by_stage) == ["new", "qualified", "proposal", "negotiation"]
    assert by_stage["proposal"] == {
        "stage": "proposal",
        "count": 2,
        "value_usd": 250_000,
        "expected_revenue_usd": 105_000,
    }
    assert by_stage["qualified"]["count"] == 0


def test_follow_ups_overdue_oldest_first_and_next_7_days_soonest_first(figures) -> None:
    overdue = [f["description"] for f in figures["follow_ups"]["overdue"]]
    upcoming = [f["description"] for f in figures["follow_ups"]["upcoming"]]
    assert overdue == ["Due -21", "Due -1"]
    assert upcoming == ["Due 0", "Due 7"]
    item = figures["follow_ups"]["overdue"][0]
    assert item["contact"]["name"] == "Dana Whitfield" and item["deal"] is None


def test_recent_activity_is_the_10_newest_entries(client) -> None:
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    times = [entry["at"] for entry in recent]
    assert times == sorted(times, reverse=True)


def test_win_rate_with_none_closed(empty_client) -> None:
    make_deal(empty_client, make_org(empty_client)["id"])
    figures = empty_client.get("/api/dashboard").json()
    assert figures["win_rate"] == {"won": 0, "lost": 0, "pct": None}
    assert figures["revenue_won"]["average_usd"] is None


def test_empty_database(empty_client) -> None:
    figures = empty_client.get("/api/dashboard").json()
    assert figures["counts"] == {"organizations": 0, "contacts": 0, "deals": 0}
    assert figures["revenue_won"]["value_usd"] == 0
    nothing = {"value_usd": 0, "count": 0}
    assert figures["funnel"][0] == {
        "stage": "new",
        **nothing,
        "open_here": nothing,
        "lost_here": nothing,
    }
    assert figures["recent"] == []


def test_the_dashboard_reflects_a_new_win(client) -> None:
    before = client.get("/api/dashboard").json()["revenue_won"]
    client.post("/api/deals/16/move", json={"stage": "won", "before_deal_id": None})
    after = client.get("/api/dashboard").json()["revenue_won"]
    assert after["count"] == before["count"] + 1
    assert after["value_usd"] == before["value_usd"] + 160_000


def test_sample_data_matches_the_spec_examples(client) -> None:
    figures = client.get("/api/dashboard").json()
    assert figures["revenue_won"] == {"value_usd": 1_080_000, "count": 10, "average_usd": 108_000}
    assert figures["open_pipeline"] == {
        "value_usd": 2_660_000,
        "count": 19,
        "expected_revenue_usd": 1_162_250,
    }
    assert (figures["win_rate"]["won"], figures["win_rate"]["lost"]) == (10, 6)
    assert figures["funnel"][0]["value_usd"] == 4_210_000
    assert figures["funnel"][-1]["value_usd"] == 1_080_000
    assert len(figures["follow_ups"]["overdue"]) == 6
    assert len(figures["follow_ups"]["upcoming"]) == 7
