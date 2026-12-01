"""GET /api/pipeline: open deals plus recently closed ones, as cards (API-10, PF-4)."""

from backend.tests.conftest import make_contact, make_deal, make_org

CARD_FIELDS = {
    "id",
    "name",
    "stage",
    "value_usd",
    "probability_pct",
    "close_date",
    "organization_name",
    "contact_name",
    "is_late",
}


def board(client) -> dict[str, list[dict]]:
    return {col["stage"]: col["cards"] for col in client.get("/api/pipeline").json()["columns"]}


def test_open_deals_and_only_recently_closed_ones(empty_client) -> None:
    org = make_org(empty_client)
    for name, stage, close in [
        ("Open", "proposal", "2027-01-10"),
        ("Won 90 days ago", "won", "2026-09-01"),
        ("Won 91 days ago", "won", "2026-08-31"),
        ("Lost last week", "lost", "2026-11-23"),
        ("Lost long ago", "lost", "2026-03-01"),
    ]:
        make_deal(empty_client, org["id"], name, stage=stage, close_date=close)

    columns = board(empty_client)

    assert list(columns) == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert [c["name"] for c in columns["proposal"]] == ["Open"]
    assert [c["name"] for c in columns["won"]] == ["Won 90 days ago"]
    assert [c["name"] for c in columns["lost"]] == ["Lost last week"]


def test_cards_are_in_position_order_with_card_fields_only(empty_client) -> None:
    org = make_org(empty_client)
    contact = make_contact(empty_client, organization_id=org["id"])
    for name in ["Bottom", "Middle", "Top"]:
        make_deal(empty_client, org["id"], name, contact_id=contact["id"], close_date="2026-11-01")

    cards = board(empty_client)["new"]

    assert [c["name"] for c in cards] == ["Top", "Middle", "Bottom"]
    assert set(cards[0]) == CARD_FIELDS
    assert cards[0]["contact_name"] == "Dana Whitfield"
    assert cards[0]["organization_name"] == "Acme Air"
    assert cards[0]["is_late"] is True


def test_sample_data_board(client) -> None:
    counts = {stage: len(cards) for stage, cards in board(client).items()}
    assert counts == {
        "new": 5,
        "qualified": 5,
        "proposal": 5,
        "negotiation": 4,
        "won": 4,
        "lost": 2,
    }
