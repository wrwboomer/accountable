"""POST /api/deals/{id}/move: card order within and across columns, with the stage rules (API-9)."""

import random

import pytest
import sqlalchemy as sa

from backend.tables import deals
from backend.tests.conftest import engine_of, make_contact, make_deal, make_org, stage_changes


def column(client, stage: str) -> list[str]:
    with engine_of(client).connect() as conn:
        rows = conn.execute(
            sa.select(deals.c.name)
            .where(deals.c.stage == stage)
            .order_by(deals.c.position, deals.c.id)
        )
        return [r.name for r in rows]


def move(client, deal: dict, stage: str, before: dict | None = None) -> dict:
    response = client.post(
        f"/api/deals/{deal['id']}/move",
        json={"stage": stage, "before_deal_id": before["id"] if before else None},
    )
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture
def board(empty_client) -> dict:
    """Column New holds A, B, C, D from top to bottom; Proposal holds X, Y."""
    org = make_org(empty_client)
    cards = {}
    for name in ["D", "C", "B", "A"]:
        cards[name] = make_deal(empty_client, org["id"], name, stage="new")
    for name in ["Y", "X"]:
        cards[name] = make_deal(empty_client, org["id"], name, stage="proposal")
    assert column(empty_client, "new") == ["A", "B", "C", "D"]
    cards["org"] = org
    return cards


def test_reorder_within_a_column(empty_client, board) -> None:
    move(empty_client, board["A"], "new", before=board["D"])
    assert column(empty_client, "new") == ["B", "C", "A", "D"]
    move(empty_client, board["D"], "new", before=board["B"])
    assert column(empty_client, "new") == ["D", "B", "C", "A"]
    move(empty_client, board["B"], "new", before=None)
    assert column(empty_client, "new") == ["D", "C", "A", "B"]
    assert stage_changes(empty_client, board["A"]["id"]) == []


def test_move_across_columns_to_the_top_middle_and_bottom(empty_client, board) -> None:
    move(empty_client, board["A"], "proposal", before=board["X"])
    assert column(empty_client, "proposal") == ["A", "X", "Y"]
    move(empty_client, board["B"], "proposal", before=board["Y"])
    assert column(empty_client, "proposal") == ["A", "X", "B", "Y"]
    move(empty_client, board["C"], "proposal", before=None)
    assert column(empty_client, "proposal") == ["A", "X", "B", "Y", "C"]
    assert column(empty_client, "new") == ["D"]


def test_into_an_empty_column(empty_client, board) -> None:
    moved = move(empty_client, board["A"], "negotiation")
    assert column(empty_client, "negotiation") == ["A"]
    assert moved["probability_pct"] == 75


def test_the_stage_rules_apply_once_per_move(empty_client, board) -> None:
    contact = make_contact(empty_client, organization_id=board["org"]["id"], status="qualified")
    empty_client.patch(
        f"/api/deals/{board['X']['id']}", json={"contact_id": contact["id"], "probability_pct": 30}
    )

    won = move(empty_client, board["X"], "won")

    assert (won["stage"], won["probability_pct"], won["close_date"]) == ("won", 100, "2026-11-30")
    assert won["became_customer"]["name"] == "Dana Whitfield"
    assert stage_changes(empty_client, board["X"]["id"]) == [("proposal", "won")]

    back = move(empty_client, board["X"], "proposal", before=board["Y"])
    assert back["close_date"] == board["X"]["close_date"]
    assert back["probability_pct"] == 50
    assert column(empty_client, "proposal") == ["X", "Y"]


def test_dropping_above_a_card_in_another_column_is_refused(empty_client, board) -> None:
    response = empty_client.post(
        f"/api/deals/{board['A']['id']}/move",
        json={"stage": "proposal", "before_deal_id": board["B"]["id"]},
    )
    assert response.status_code == 422
    assert response.json()["detail"][0]["field"] == "before_deal_id"


def test_positions_stay_in_order_after_many_moves(empty_client) -> None:
    org = make_org(empty_client)
    stages = ["new", "qualified", "proposal"]
    names = [f"Deal {i}" for i in range(12)]
    cards = {name: make_deal(empty_client, org["id"], name, stage="new") for name in names}
    expected = {stage: [] for stage in stages}
    expected["new"] = column(empty_client, "new")
    rng = random.Random(7)

    for _ in range(60):
        name = rng.choice(names)
        stage = rng.choice(stages)
        source = next(s for s in stages if name in expected[s])
        expected[source].remove(name)
        target = expected[stage]
        index = rng.randint(0, len(target))
        before = cards[target[index]] if index < len(target) else None
        move(empty_client, cards[name], stage, before=before)
        target.insert(index, name)

    for stage in stages:
        assert column(empty_client, stage) == expected[stage]
