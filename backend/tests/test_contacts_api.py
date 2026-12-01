"""Contacts: create, update, status changes and the main-contact rule (DM-3, BR-5, D5)."""

from backend.tests.conftest import make_contact, make_deal, make_org, status_changes


def test_create_with_defaults(empty_client) -> None:
    contact = make_contact(empty_client, "Sarah Kim", email="sarah@mail.example")
    assert contact["status"] == "lead"
    assert contact["organization"] is None
    assert contact["deals"] == []


def test_create_with_an_organization(empty_client) -> None:
    org = make_org(empty_client, "Meridian Cargo Lines", industry="Airline")
    contact = make_contact(
        empty_client,
        organization_id=org["id"],
        status="customer",
        job_title="COO",
        phone="+1 312-555-0101",
    )
    assert contact["organization"] == {
        "id": org["id"],
        "name": "Meridian Cargo Lines",
        "industry": "Airline",
        "website": None,
    }
    assert contact["status"] == "customer"


def test_field_errors(empty_client) -> None:
    response = empty_client.post(
        "/api/contacts", json={"name": "", "email": "not-an-email", "status": "vip"}
    )
    assert response.json() == {
        "detail": [
            {"field": "name", "message": "Enter a name"},
            {"field": "email", "message": "Enter an email address, such as name@example.com"},
            {"field": "status", "message": "Choose one of the options"},
        ]
    }
    unknown_org = empty_client.post("/api/contacts", json={"name": "A", "organization_id": 999})
    assert unknown_org.json() == {
        "detail": [{"field": "organization_id", "message": "Choose an organization"}]
    }


def test_adding_a_contact_records_no_status_change(empty_client) -> None:
    contact = make_contact(empty_client, status="customer")
    assert status_changes(empty_client, contact["id"]) == []


def test_a_status_change_by_hand_is_recorded(empty_client) -> None:
    contact = make_contact(empty_client)

    empty_client.patch(f"/api/contacts/{contact['id']}", json={"status": "qualified"})
    empty_client.patch(f"/api/contacts/{contact['id']}", json={"job_title": "VP"})
    empty_client.patch(f"/api/contacts/{contact['id']}", json={"status": "qualified"})

    assert status_changes(empty_client, contact["id"]) == [("lead", "qualified")]


def test_changing_organization_clears_main_contact_on_the_old_organizations_deals(
    empty_client,
) -> None:
    old_org = make_org(empty_client, "Bramblewood Air")
    new_org = make_org(empty_client, "Skylark Express")
    dana = make_contact(empty_client, organization_id=old_org["id"])
    other = make_contact(empty_client, "Owen Kittredge", organization_id=old_org["id"])
    first = make_deal(empty_client, old_org["id"], "One", contact_id=dana["id"])
    second = make_deal(empty_client, old_org["id"], "Two", contact_id=dana["id"])
    kept = make_deal(empty_client, old_org["id"], "Three", contact_id=other["id"])

    updated = empty_client.patch(
        f"/api/contacts/{dana['id']}", json={"organization_id": new_org["id"]}
    ).json()

    assert updated["deals"] == []
    for deal in (first, second):
        assert empty_client.get(f"/api/deals/{deal['id']}").json()["contact_id"] is None
    assert empty_client.get(f"/api/deals/{kept['id']}").json()["contact_id"] == other["id"]


def test_moving_to_no_organization_also_clears_main_contact(empty_client) -> None:
    org = make_org(empty_client)
    dana = make_contact(empty_client, organization_id=org["id"])
    deal = make_deal(empty_client, org["id"], contact_id=dana["id"])

    empty_client.patch(f"/api/contacts/{dana['id']}", json={"organization_id": None})

    assert empty_client.get(f"/api/deals/{deal['id']}").json()["contact_id"] is None


def test_editing_other_fields_keeps_main_contact(empty_client) -> None:
    org = make_org(empty_client)
    dana = make_contact(empty_client, organization_id=org["id"])
    deal = make_deal(empty_client, org["id"], contact_id=dana["id"])

    empty_client.patch(
        f"/api/contacts/{dana['id']}", json={"phone": "555-0100", "organization_id": org["id"]}
    )

    assert empty_client.get(f"/api/deals/{deal['id']}").json()["contact_id"] == dana["id"]


def test_contact_detail_lists_their_deals(client) -> None:
    dana = client.get("/api/contacts/4").json()
    assert dana["name"] == "Dana Whitfield"
    assert dana["organization"]["name"] == "Bramblewood Air"
    assert {d["name"] for d in dana["deals"]} == {
        "ATR 72 replacement mission analysis",
        "Fleet planning study",
    }
