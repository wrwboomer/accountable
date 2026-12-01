"""Deals: create defaults, stage rules through PATCH, and the main contact rules."""

from datetime import date, timedelta

import pytest

from backend.tests.conftest import (
    make_contact,
    make_deal,
    make_org,
    stage_changes,
    status_changes,
)

TODAY = date(2026, 11, 30)


@pytest.fixture
def org(empty_client) -> dict:
    return make_org(empty_client)


def test_create_defaults(empty_client, org) -> None:
    deal = make_deal(empty_client, org["id"])

    assert deal["stage"] == "new"
    assert deal["probability_pct"] == 10
    assert deal["close_date"] == str(TODAY + timedelta(days=30))
    assert deal["saved_expected_close_date"] is None
    assert deal["expected_revenue_usd"] == 10_000
    assert deal["organization"] == {"id": org["id"], "name": "Acme Air"}
    assert deal["contact"] is None
    assert stage_changes(empty_client, deal["id"]) == []


def test_create_with_values_from_the_form(empty_client, org) -> None:
    deal = make_deal(
        empty_client, org["id"], stage="proposal", probability_pct=40, close_date="2027-01-15"
    )
    assert (deal["probability_pct"], deal["close_date"]) == (40, "2027-01-15")


def test_a_new_deal_goes_to_the_top_of_its_column(empty_client, org) -> None:
    first = make_deal(empty_client, org["id"], "First")
    second = make_deal(empty_client, org["id"], "Second")
    assert second["position"] < first["position"]


@pytest.mark.parametrize("stage, probability", [("won", 100), ("lost", 0)])
def test_created_as_won_or_lost(empty_client, org, stage, probability) -> None:
    contact = make_contact(empty_client, organization_id=org["id"], status="qualified")

    deal = make_deal(empty_client, org["id"], stage=stage, contact_id=contact["id"])

    assert deal["probability_pct"] == probability
    assert deal["close_date"] == str(TODAY)
    assert stage_changes(empty_client, deal["id"]) == []
    if stage == "won":
        assert deal["became_customer"] == {
            "id": contact["id"],
            "name": "Dana Whitfield",
            "from_status": "qualified",
        }
        assert status_changes(empty_client, contact["id"]) == [("qualified", "customer")]
    else:
        assert deal["became_customer"] is None
        assert status_changes(empty_client, contact["id"]) == []


def test_field_errors(empty_client, org) -> None:
    response = empty_client.post(
        "/api/deals",
        json={"name": "X", "organization_id": org["id"], "value_usd": -5, "probability_pct": 101},
    )
    assert response.json() == {
        "detail": [
            {"field": "value_usd", "message": "Enter a value from $0 to $1,000,000,000"},
            {"field": "probability_pct", "message": "Enter a probability from 0 to 100"},
        ]
    }
    missing = empty_client.post("/api/deals", json={"name": "X", "value_usd": 1})
    assert missing.json() == {
        "detail": [{"field": "organization_id", "message": "Choose an organization"}]
    }


def test_stage_change_through_patch_applies_the_rules(empty_client, org) -> None:
    contact = make_contact(empty_client, organization_id=org["id"], status="lead")
    deal = make_deal(
        empty_client,
        org["id"],
        stage="negotiation",
        contact_id=contact["id"],
        close_date="2026-12-20",
    )

    won = empty_client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()

    assert (won["stage"], won["probability_pct"], won["close_date"]) == ("won", 100, str(TODAY))
    assert won["saved_expected_close_date"] == "2026-12-20"
    assert won["became_customer"]["name"] == "Dana Whitfield"
    assert stage_changes(empty_client, deal["id"]) == [("negotiation", "won")]
    assert status_changes(empty_client, contact["id"]) == [("lead", "customer")]

    reopened = empty_client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()

    assert (reopened["probability_pct"], reopened["close_date"]) == (50, "2026-12-20")
    assert reopened["saved_expected_close_date"] is None
    assert reopened["became_customer"] is None
    assert empty_client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"


def test_the_form_sends_its_own_probability_and_close_date(empty_client, org) -> None:
    deal = make_deal(empty_client, org["id"], stage="proposal", close_date="2026-12-20")

    won = empty_client.patch(
        f"/api/deals/{deal['id']}",
        json={"stage": "won", "probability_pct": 100, "close_date": "2026-11-27"},
    ).json()

    assert won["close_date"] == "2026-11-27"
    assert won["saved_expected_close_date"] == "2026-12-20"


def test_won_makes_the_contact_a_customer_once(empty_client, org) -> None:
    contact = make_contact(empty_client, organization_id=org["id"], status="customer")
    deal = make_deal(empty_client, org["id"], stage="proposal", contact_id=contact["id"])

    won = empty_client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()

    assert won["became_customer"] is None
    assert status_changes(empty_client, contact["id"]) == []


def test_a_stage_change_puts_the_deal_at_the_top_of_its_new_column(empty_client, org) -> None:
    waiting = make_deal(empty_client, org["id"], "Already in Proposal", stage="proposal")
    moving = make_deal(empty_client, org["id"], "Moving", stage="new")

    moved = empty_client.patch(f"/api/deals/{moving['id']}", json={"stage": "proposal"}).json()

    proposal_top = empty_client.get(f"/api/deals/{waiting['id']}").json()["position"]
    assert moved["position"] < proposal_top


def test_editing_other_fields_changes_nothing_else(empty_client, org) -> None:
    contact = make_contact(empty_client, organization_id=org["id"], status="qualified")
    deal = make_deal(
        empty_client,
        org["id"],
        stage="proposal",
        probability_pct=40,
        close_date="2027-01-10",
        contact_id=contact["id"],
    )

    edited = empty_client.patch(
        f"/api/deals/{deal['id']}",
        json={"name": "Renamed", "value_usd": 150_000, "stage": "proposal"},
    ).json()

    assert edited["name"] == "Renamed"
    assert (edited["stage"], edited["probability_pct"], edited["close_date"]) == (
        "proposal",
        40,
        "2027-01-10",
    )
    assert edited["position"] == deal["position"]
    assert stage_changes(empty_client, deal["id"]) == []
    assert empty_client.get(f"/api/contacts/{contact['id']}").json()["status"] == "qualified"


def test_a_hand_set_probability_stays_until_the_next_stage_change(empty_client, org) -> None:
    deal = make_deal(empty_client, org["id"], stage="proposal")
    empty_client.patch(f"/api/deals/{deal['id']}", json={"probability_pct": 35})
    empty_client.patch(f"/api/deals/{deal['id']}", json={"name": "Still 35"})
    assert empty_client.get(f"/api/deals/{deal['id']}").json()["probability_pct"] == 35

    moved = empty_client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()

    assert moved["probability_pct"] == 75


def test_a_main_contact_from_another_organization_is_refused(empty_client, org) -> None:
    other_org = make_org(empty_client, "Other Air")
    outsider = make_contact(empty_client, organization_id=other_org["id"])
    no_org = make_contact(empty_client, "Sarah Kim")
    expected = {
        "detail": [
            {"field": "contact_id", "message": "Choose a contact at this deal's organization"}
        ]
    }

    for contact in (outsider, no_org):
        response = empty_client.post(
            "/api/deals",
            json={
                "name": "X",
                "organization_id": org["id"],
                "value_usd": 1,
                "contact_id": contact["id"],
            },
        )
        assert response.json() == expected

    deal = make_deal(empty_client, org["id"])
    response = empty_client.patch(f"/api/deals/{deal['id']}", json={"contact_id": outsider["id"]})
    assert response.json() == expected


def test_changing_organization_clears_the_main_contact(empty_client, org) -> None:
    other_org = make_org(empty_client, "Other Air")
    contact = make_contact(empty_client, organization_id=org["id"])
    other_contact = make_contact(empty_client, "Owen Kittredge", organization_id=other_org["id"])
    deal = make_deal(empty_client, org["id"], contact_id=contact["id"])

    moved = empty_client.patch(
        f"/api/deals/{deal['id']}", json={"organization_id": other_org["id"]}
    ).json()
    assert moved["contact"] is None

    named = empty_client.patch(
        f"/api/deals/{deal['id']}",
        json={"organization_id": org["id"], "contact_id": contact["id"]},
    ).json()
    assert named["contact"] == {"id": contact["id"], "name": "Dana Whitfield"}

    switched = empty_client.patch(
        f"/api/deals/{deal['id']}",
        json={"organization_id": other_org["id"], "contact_id": other_contact["id"]},
    ).json()
    assert switched["contact"]["id"] == other_contact["id"]


def test_late_flag(empty_client, org) -> None:
    late = make_deal(empty_client, org["id"], close_date=str(TODAY - timedelta(days=1)))
    due_today = make_deal(empty_client, org["id"], close_date=str(TODAY))
    assert late["is_late"] is True
    assert due_today["is_late"] is False
