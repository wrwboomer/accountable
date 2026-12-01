"""The sample data matches the spec's counts and rules (SD-1)."""

import re
from collections import Counter
from datetime import UTC, date, datetime, timedelta

import pytest
import sqlalchemy as sa

from backend import config, db, rules, sample_data
from backend.tables import activities, changes, contacts, deals, organizations

TODAY = date(2026, 11, 30)


def load_into(path) -> sa.Engine:
    engine = db.make_engine(path)
    with engine.begin() as conn:
        db.create_schema(conn)
        sample_data.load(conn)
    return engine


@pytest.fixture
def data(tmp_path) -> dict[str, list[dict]]:
    engine = load_into(tmp_path / "sample.db")
    with engine.connect() as conn:
        rows = {
            name: [dict(r._mapping) for r in conn.execute(sa.select(table))]
            for name, table in [
                ("orgs", organizations),
                ("contacts", contacts),
                ("deals", deals),
                ("activities", activities),
                ("changes", changes),
            ]
        }
    engine.dispose()
    return rows


def test_record_counts(data) -> None:
    assert [len(data[k]) for k in ("orgs", "contacts", "deals", "activities")] == [15, 40, 35, 80]


def test_organizations_mix_and_notes(data) -> None:
    industries = Counter(o["industry"] for o in data["orgs"])
    assert industries == {
        "Airline": 4,
        "Aircraft leasing": 3,
        "Engine leasing": 1,
        "MRO": 3,
        "Airport": 2,
        "Business aviation": 1,
        "Aviation finance": 1,
    }
    with_notes = sum(1 for o in data["orgs"] if o["notes"])
    assert 6 <= with_notes <= 9


def test_contact_status_mix(data) -> None:
    statuses = Counter(c["status"] for c in data["contacts"])
    assert statuses == {"lead": 12, "qualified": 10, "customer": 18}
    leads_without_org = [
        c for c in data["contacts"] if c["status"] == "lead" and c["organization_id"] is None
    ]
    assert len(leads_without_org) == 4
    assert all(c["organization_id"] is not None for c in data["contacts"] if c["status"] != "lead")


def test_stage_mix(data) -> None:
    stages = Counter(d["stage"] for d in data["deals"])
    assert stages == {
        "new": 5,
        "qualified": 5,
        "proposal": 5,
        "negotiation": 4,
        "won": 10,
        "lost": 6,
    }


def test_value_range_and_spread(data) -> None:
    values = [d["value_usd"] for d in data["deals"]]
    assert all(25_000 <= v <= 500_000 and v % 5_000 == 0 for v in values)
    assert sum(1 for v in values if 50_000 <= v <= 200_000) >= 22


def test_headline_figures(data) -> None:
    won = [d for d in data["deals"] if d["stage"] == "won"]
    lost = [d for d in data["deals"] if d["stage"] == "lost"]
    open_deals = [d for d in data["deals"] if d["stage"] in rules.OPEN_STAGES]
    assert sum(d["value_usd"] for d in won) == 1_080_000
    assert sum(d["value_usd"] for d in lost) == 470_000
    assert sum(d["value_usd"] for d in open_deals) == 2_660_000
    expected = sum(d["value_usd"] * d["probability_pct"] for d in open_deals) / 100
    assert expected == 1_162_250


def test_closed_deals_spread_over_the_past_12_months(data) -> None:
    window_start = date(2025, 12, 1)
    won = [d["close_date"] for d in data["deals"] if d["stage"] == "won"]
    lost = [d["close_date"] for d in data["deals"] if d["stage"] == "lost"]
    assert all(window_start <= d <= TODAY for d in won + lost)
    assert len({(d.year, d.month) for d in won}) >= 9
    last_90_days = TODAY - timedelta(days=90)
    assert sum(1 for d in won if d > last_90_days) == 4
    assert sum(1 for d in lost if d > last_90_days) == 2


def test_open_deals_close_in_the_next_3_months_except_3_late_ones(data) -> None:
    open_deals = [d for d in data["deals"] if d["stage"] in rules.OPEN_STAGES]
    late = [d for d in open_deals if d["close_date"] < TODAY]
    assert len(late) == 3
    assert all(5 <= (TODAY - d["close_date"]).days <= 40 for d in late)
    on_time = [d for d in open_deals if d["close_date"] >= TODAY]
    assert all((d["close_date"] - TODAY).days <= 92 for d in on_time)


def test_three_open_deals_have_a_hand_set_probability(data) -> None:
    hand_set = [
        d for d in data["deals"] if d["probability_pct"] != rules.USUAL_PROBABILITY[d["stage"]]
    ]
    assert len(hand_set) == 3
    assert all(d["stage"] in rules.OPEN_STAGES for d in hand_set)


def test_main_contacts(data) -> None:
    contacts_by_id = {c["id"]: c for c in data["contacts"]}
    without = [d for d in data["deals"] if d["contact_id"] is None]
    assert len(without) == 2
    for deal in data["deals"]:
        if deal["contact_id"] is not None:
            assert contacts_by_id[deal["contact_id"]]["organization_id"] == deal["organization_id"]
        if deal["stage"] == "won":
            assert contacts_by_id[deal["contact_id"]]["status"] == "customer"


def test_stage_histories_fit_with_one_skipped_stage(data) -> None:
    history: dict[int, list[dict]] = {}
    for change in sorted(data["changes"], key=lambda c: (c["changed_at"], c["id"])):
        if change["kind"] == "stage":
            history.setdefault(change["deal_id"], []).append(change)
    skipped = 0
    for deal in data["deals"]:
        steps = history.get(deal["id"], [])
        if deal["stage"] == "new":
            assert steps == []
            continue
        assert steps[0]["from_value"] == "new"
        assert steps[-1]["to_value"] == deal["stage"]
        for earlier, later in zip(steps, steps[1:], strict=False):
            assert earlier["to_value"] == later["from_value"]
        for step in steps:
            jump = rules.STAGE_ORDER[step["to_value"]] - rules.STAGE_ORDER[step["from_value"]]
            if step["to_value"] != "lost" and jump > 1:
                skipped += 1
    assert skipped == 1


def test_status_changes_fit_the_won_deals(data) -> None:
    status_changes = [c for c in data["changes"] if c["kind"] == "status"]
    assert len(status_changes) == 10
    contacts_by_id = {c["id"]: c for c in data["contacts"]}
    for change in status_changes:
        assert contacts_by_id[change["contact_id"]]["status"] == change["to_value"] or (
            change["to_value"] == "qualified"
        )
    became_customers = {c["contact_id"] for c in status_changes if c["to_value"] == "customer"}
    won_contacts = {d["contact_id"] for d in data["deals"] if d["stage"] == "won"}
    assert became_customers <= won_contacts


def test_activity_mix(data) -> None:
    acts = data["activities"]
    assert Counter(a["type"] for a in acts) == {"call": 30, "email": 25, "note": 25}
    assert sum(1 for a in acts if a["deal_id"]) == 45
    assert sum(1 for a in acts if a["contact_id"]) == 35
    six_months_ago = datetime(2026, 11, 30, tzinfo=UTC) - timedelta(days=181)
    assert all(six_months_ago <= a["occurred_at"] <= config.now() for a in acts)


def test_follow_up_mix(data) -> None:
    due = [a for a in data["activities"] if a["follow_up_date"] and not a["follow_up_done"]]
    done = [a for a in data["activities"] if a["follow_up_done"]]
    offsets = sorted((a["follow_up_date"] - TODAY).days for a in due)
    overdue = [o for o in offsets if o < 0]
    upcoming = [o for o in offsets if 0 <= o <= 7]
    later = [o for o in offsets if o > 7]
    assert len(overdue) == 6 and all(-21 <= o <= -1 for o in overdue)
    assert len(upcoming) == 7 and 0 in upcoming and 1 in upcoming
    assert len(later) == 4 and all(10 <= o <= 30 for o in later)
    assert len(done) == 12


def test_invented_contact_details(data) -> None:
    assert all(o["website"].endswith(".example") for o in data["orgs"])
    assert all(c["email"].endswith(".example") for c in data["contacts"])
    assert all(re.search(r"555-01\d\d$", c["phone"]) for c in data["contacts"])


def test_the_same_data_on_every_run(tmp_path, monkeypatch) -> None:
    fixed_now = datetime(2026, 11, 30, 18, 0, tzinfo=UTC)
    monkeypatch.setattr(config, "now", lambda: fixed_now)

    def dump(path) -> list:
        engine = load_into(path)
        with engine.connect() as conn:
            result = [
                list(conn.execute(sa.select(t).order_by(t.c.id)))
                for t in (organizations, contacts, deals, activities, changes)
            ]
        engine.dispose()
        return result

    assert dump(tmp_path / "one.db") == dump(tmp_path / "two.db")
