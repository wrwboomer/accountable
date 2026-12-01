"""Deleting: what each delete keeps, clears or deletes, and the delete checks (BR-9)."""

import sqlalchemy as sa

from backend.tables import activities, changes, contacts
from backend.tests.conftest import (
    count,
    engine_of,
    make_activity,
    make_contact,
    make_deal,
    make_org,
)


def test_an_organization_with_deals_is_refused(empty_client) -> None:
    org = make_org(empty_client, "Bramblewood Air")
    deal = make_deal(
        empty_client,
        org["id"],
        "Fleet planning study",
        stage="negotiation",
        close_date="2026-12-14",
    )
    make_activity(empty_client, deal_id=deal["id"])

    response = empty_client.delete(f"/api/organizations/{org['id']}")

    assert response.status_code == 409
    assert response.json()["detail"] == {
        "message": "Bramblewood Air still has 1 deal. Move each one to another organization or "
        "delete it, then you can delete Bramblewood Air.",
        "deals": [
            {
                "id": deal["id"],
                "name": "Fleet planning study",
                "stage": "negotiation",
                "value_usd": 100_000,
                "close_date": "2026-12-14",
                "activity_count": 1,
            }
        ],
    }
    assert empty_client.get(f"/api/organizations/{org['id']}").status_code == 200


def test_an_organizations_contacts_are_kept_with_no_organization(empty_client) -> None:
    org = make_org(empty_client)
    for name in ["A One", "B Two"]:
        make_contact(empty_client, name, organization_id=org["id"])

    check = empty_client.get(f"/api/organizations/{org['id']}/delete-check").json()
    assert check == {"contact_count": 2, "deals": []}

    assert empty_client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert count(empty_client, contacts) == 2
    with engine_of(empty_client).connect() as conn:
        assert conn.execute(sa.select(contacts.c.organization_id)).scalars().all() == [None, None]


def test_moving_the_last_deal_away_lets_the_organization_go(empty_client) -> None:
    org = make_org(empty_client)
    other = make_org(empty_client, "Other Air")
    deal = make_deal(empty_client, org["id"])
    empty_client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other["id"]})
    assert empty_client.delete(f"/api/organizations/{org['id']}").status_code == 204


def test_a_contacts_deals_are_kept_and_their_activities_deleted(empty_client) -> None:
    org = make_org(empty_client)
    dana = make_contact(empty_client, organization_id=org["id"])
    deal = make_deal(empty_client, org["id"], contact_id=dana["id"])
    second = make_deal(empty_client, org["id"], "Second", contact_id=dana["id"])
    for _ in range(3):
        make_activity(empty_client, contact_id=dana["id"])
    on_deal = make_activity(empty_client, deal_id=deal["id"])
    empty_client.patch(f"/api/contacts/{dana['id']}", json={"status": "qualified"})

    check = empty_client.get(f"/api/contacts/{dana['id']}/delete-check").json()
    assert check == {"deal_count": 2, "activity_count": 3}

    assert empty_client.delete(f"/api/contacts/{dana['id']}").status_code == 204

    for kept in (deal, second):
        assert empty_client.get(f"/api/deals/{kept['id']}").json()["contact_id"] is None
    with engine_of(empty_client).connect() as conn:
        remaining = conn.execute(sa.select(activities.c.id)).scalars().all()
        status_rows = conn.execute(
            sa.select(sa.func.count()).where(changes.c.kind == "status")
        ).scalar_one()
    assert remaining == [on_deal["id"]]
    assert status_rows == 0


def test_a_deals_activities_and_stage_changes_are_deleted(empty_client) -> None:
    org = make_org(empty_client)
    deal = make_deal(empty_client, org["id"])
    for _ in range(5):
        make_activity(empty_client, deal_id=deal["id"])
    empty_client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})

    assert empty_client.get(f"/api/deals/{deal['id']}/delete-check").json() == {"activity_count": 5}
    assert empty_client.delete(f"/api/deals/{deal['id']}").status_code == 204

    assert count(empty_client, activities) == 0
    assert count(empty_client, changes) == 0


def test_deleting_an_activity_deletes_just_that_activity(empty_client) -> None:
    contact = make_contact(empty_client)
    first = make_activity(empty_client, contact_id=contact["id"])
    make_activity(empty_client, contact_id=contact["id"])

    assert empty_client.delete(f"/api/activities/{first['id']}").status_code == 204
    assert count(empty_client, activities) == 1
    assert empty_client.get(f"/api/contacts/{contact['id']}").status_code == 200


def test_foreign_keys_are_on(empty_client) -> None:
    with engine_of(empty_client).connect() as conn:
        assert conn.execute(sa.text("PRAGMA foreign_keys")).scalar_one() == 1


def test_sample_data_delete_checks_match_the_spec_examples(client) -> None:
    assert client.get("/api/organizations/2/delete-check").json()["contact_count"] == 4
    assert len(client.get("/api/organizations/2/delete-check").json()["deals"]) == 3
    assert client.get("/api/contacts/4/delete-check").json() == {
        "deal_count": 2,
        "activity_count": 6,
    }
    fleet_planning = 16
    assert client.get(f"/api/deals/{fleet_planning}").json()["name"] == "Fleet planning study"
    assert client.get(f"/api/deals/{fleet_planning}/delete-check").json() == {"activity_count": 5}
