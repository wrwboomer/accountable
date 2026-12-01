"""Activities: one record each, follow-ups and done (DM-5, BR-7)."""

import pytest

from backend.tests.conftest import make_activity, make_contact, make_deal, make_org


@pytest.fixture
def records(empty_client) -> dict:
    org = make_org(empty_client)
    contact = make_contact(empty_client, organization_id=org["id"])
    deal = make_deal(empty_client, org["id"], contact_id=contact["id"])
    return {"contact": contact, "deal": deal}


def test_logged_on_a_contact_or_a_deal(empty_client, records) -> None:
    on_contact = make_activity(empty_client, contact_id=records["contact"]["id"])
    on_deal = make_activity(
        empty_client, deal_id=records["deal"]["id"], type="note", description="Line one\nLine two"
    )
    assert on_contact["contact_id"] == records["contact"]["id"] and on_contact["deal_id"] is None
    assert on_deal["description"] == "Line one\nLine two"


def test_exactly_one_record_is_required(empty_client, records) -> None:
    base = {"type": "call", "description": "x", "occurred_at": "2026-11-30T15:00:00Z"}
    neither = empty_client.post("/api/activities", json=base)
    both = empty_client.post(
        "/api/activities",
        json={**base, "contact_id": records["contact"]["id"], "deal_id": records["deal"]["id"]},
    )
    for response in (neither, both):
        assert response.status_code == 422
        assert response.json()["detail"][0]["message"] == (
            "Log an activity on either a contact or a deal"
        )


def test_field_errors(empty_client, records) -> None:
    response = empty_client.post(
        "/api/activities",
        json={
            "type": "meeting",
            "description": " ",
            "contact_id": records["contact"]["id"],
            "occurred_at": "2026-11-30T15:00:00",
        },
    )
    assert response.json() == {
        "detail": [
            {"field": "type", "message": "Choose one of the options"},
            {"field": "description", "message": "Enter a description"},
            {"field": "occurred_at", "message": "Enter a date and time"},
        ]
    }


def test_marking_a_follow_up_done(empty_client, records) -> None:
    activity = make_activity(
        empty_client, contact_id=records["contact"]["id"], follow_up_date="2026-12-04"
    )
    assert activity["follow_up_done"] is False

    done = empty_client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True})

    assert done.json()["follow_up_done"] is True


def test_removing_the_follow_up_date_clears_done(empty_client, records) -> None:
    activity = make_activity(
        empty_client,
        contact_id=records["contact"]["id"],
        follow_up_date="2026-12-04",
        follow_up_done=True,
    )

    cleared = empty_client.patch(
        f"/api/activities/{activity['id']}", json={"follow_up_date": None}
    ).json()

    assert cleared["follow_up_date"] is None
    assert cleared["follow_up_done"] is False


def test_done_without_a_follow_up_date_is_not_kept(empty_client, records) -> None:
    activity = make_activity(empty_client, contact_id=records["contact"]["id"], follow_up_done=True)
    assert activity["follow_up_done"] is False


def test_an_activity_cant_be_moved_to_another_record(empty_client, records) -> None:
    activity = make_activity(empty_client, contact_id=records["contact"]["id"])

    response = empty_client.patch(
        f"/api/activities/{activity['id']}",
        json={"deal_id": records["deal"]["id"], "contact_id": None},
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["message"] == (
        "An activity stays with the record it was logged on"
    )
    reloaded = empty_client.patch(f"/api/activities/{activity['id']}", json={}).json()
    assert reloaded["contact_id"] == records["contact"]["id"]


def test_edit_and_delete(empty_client, records) -> None:
    activity = make_activity(empty_client, deal_id=records["deal"]["id"])

    edited = empty_client.patch(
        f"/api/activities/{activity['id']}", json={"type": "email", "description": "Sent the scope"}
    ).json()
    assert (edited["type"], edited["description"]) == ("email", "Sent the scope")

    assert empty_client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert empty_client.delete(f"/api/activities/{activity['id']}").status_code == 404
