"""What each timeline shows (Decision 7), its order and its paging (BR-8)."""

import pytest

from backend.tests.conftest import make_activity, make_contact, make_deal, make_org


def entries(client, path: str) -> list[tuple]:
    response = client.get(path)
    assert response.status_code == 200, response.text
    result = []
    for item in response.json()["items"]:
        if item["kind"] == "activity":
            result.append(("activity", item["activity"]["description"]))
        else:
            result.append((item["kind"], f"{item['from']}>{item['to']}"))
    return result


@pytest.fixture
def world(empty_client) -> dict:
    org = make_org(empty_client)
    other_org = make_org(empty_client, "Other Air")
    dana = make_contact(empty_client, organization_id=org["id"])
    owen = make_contact(empty_client, "Owen Kittredge", organization_id=org["id"])
    deal = make_deal(empty_client, org["id"], contact_id=dana["id"])
    elsewhere = make_deal(empty_client, other_org["id"], "Elsewhere")

    def log(description: str, at: str, **record) -> None:
        make_activity(empty_client, description=description, occurred_at=at, **record)

    log("On Dana", "2026-11-20T15:00:00Z", contact_id=dana["id"])
    log("On the deal", "2026-11-22T15:00:00Z", deal_id=deal["id"])
    log("On Owen", "2026-11-24T15:00:00Z", contact_id=owen["id"])
    log("Elsewhere", "2026-11-25T15:00:00Z", deal_id=elsewhere["id"])
    empty_client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    empty_client.patch(f"/api/contacts/{dana['id']}", json={"status": "qualified"})
    return {"org": org, "dana": dana, "owen": owen, "deal": deal}


def test_deal_timeline(empty_client, world) -> None:
    assert entries(empty_client, f"/api/deals/{world['deal']['id']}/timeline") == [
        ("stage", "new>qualified"),
        ("activity", "On the deal"),
    ]


def test_contact_timeline_has_their_deals_activities_but_not_stage_changes(
    empty_client, world
) -> None:
    assert entries(empty_client, f"/api/contacts/{world['dana']['id']}/timeline") == [
        ("status", "lead>qualified"),
        ("activity", "On the deal"),
        ("activity", "On Dana"),
    ]


def test_deal_activities_follow_the_current_main_contact(empty_client, world) -> None:
    empty_client.patch(
        f"/api/deals/{world['deal']['id']}", json={"contact_id": world["owen"]["id"]}
    )

    assert ("activity", "On the deal") not in entries(
        empty_client, f"/api/contacts/{world['dana']['id']}/timeline"
    )
    assert entries(empty_client, f"/api/contacts/{world['owen']['id']}/timeline") == [
        ("activity", "On Owen"),
        ("activity", "On the deal"),
    ]


def test_organization_timeline_has_everything_on_its_contacts_and_deals(
    empty_client, world
) -> None:
    assert entries(empty_client, f"/api/organizations/{world['org']['id']}/timeline") == [
        ("status", "lead>qualified"),
        ("stage", "new>qualified"),
        ("activity", "On Owen"),
        ("activity", "On the deal"),
        ("activity", "On Dana"),
    ]


def test_entries_from_another_record_name_it(empty_client, world) -> None:
    items = empty_client.get(f"/api/contacts/{world['dana']['id']}/timeline").json()["items"]
    on_deal = next(i for i in items if i["kind"] == "activity" and i["deal"])
    assert on_deal["deal"] == {"id": world["deal"]["id"], "name": "Fleet study"}
    status = items[0]
    assert status["contact"] == {"id": world["dana"]["id"], "name": "Dana Whitfield"}


def test_ties_go_to_the_newest_id_first(empty_client) -> None:
    contact = make_contact(empty_client)
    for description in ["First", "Second", "Third"]:
        make_activity(
            empty_client,
            contact_id=contact["id"],
            description=description,
            occurred_at="2026-11-30T15:00:00Z",
        )
    assert entries(empty_client, f"/api/contacts/{contact['id']}/timeline") == [
        ("activity", "Third"),
        ("activity", "Second"),
        ("activity", "First"),
    ]


def test_cursor_paging(empty_client) -> None:
    contact = make_contact(empty_client)
    for day in range(1, 6):
        make_activity(
            empty_client,
            contact_id=contact["id"],
            description=f"Day {day}",
            occurred_at=f"2026-11-0{day}T15:00:00Z",
        )
    path = f"/api/contacts/{contact['id']}/timeline"

    first = empty_client.get(f"{path}?limit=2").json()
    second = empty_client.get(f"{path}?limit=2&cursor={first['next_cursor']}").json()
    third = empty_client.get(f"{path}?limit=2&cursor={second['next_cursor']}").json()

    descriptions = [
        i["activity"]["description"] for page in (first, second, third) for i in page["items"]
    ]
    assert descriptions == ["Day 5", "Day 4", "Day 3", "Day 2", "Day 1"]
    assert third["next_cursor"] is None


def test_timelines_load_50_at_a_time(client) -> None:
    body = client.get("/api/organizations/1/timeline").json()
    assert len(body["items"]) <= 50


def test_follow_up_state_in_entries(empty_client) -> None:
    contact = make_contact(empty_client)
    make_activity(empty_client, contact_id=contact["id"], follow_up_date="2026-11-29")
    item = empty_client.get(f"/api/contacts/{contact['id']}/timeline").json()["items"][0]
    assert item["activity"]["follow_up_state"] == "overdue"


def test_missing_record_is_404(empty_client) -> None:
    for path in [
        "/api/deals/9/timeline",
        "/api/contacts/9/timeline",
        "/api/organizations/9/timeline",
    ]:
        assert empty_client.get(path).status_code == 404
