"""Organizations: create, read, update, unique names, field errors and figures (DM-2, D10)."""

from backend.tests.conftest import make_contact, make_deal, make_org


def test_create_read_and_update(empty_client) -> None:
    created = make_org(
        empty_client,
        "Skylark Express",
        website="https://skylark.example",
        industry="Airline",
        notes="Low-cost carrier",
    )
    assert created["name"] == "Skylark Express"
    assert created["industry"] == "Airline"
    assert created["contacts"] == [] and created["deals"] == []

    read = empty_client.get(f"/api/organizations/{created['id']}").json()
    assert read["website"] == "https://skylark.example"

    updated = empty_client.patch(
        f"/api/organizations/{created['id']}", json={"notes": "", "industry": "Airline (LCC)"}
    ).json()
    assert updated["notes"] is None
    assert updated["industry"] == "Airline (LCC)"
    assert updated["name"] == "Skylark Express"


def test_names_are_trimmed_and_unique_ignoring_case_and_spaces(empty_client) -> None:
    first = make_org(empty_client, "  Halcyon Airways  ")
    assert first["name"] == "Halcyon Airways"

    for name in ["halcyon airways", " HALCYON AIRWAYS "]:
        response = empty_client.post("/api/organizations", json={"name": name})
        assert response.status_code == 422
        assert response.json() == {
            "detail": [
                {"field": "name", "message": "An organization with this name already exists."}
            ]
        }

    other = make_org(empty_client, "Other Air")
    renamed = empty_client.patch(
        f"/api/organizations/{other['id']}", json={"name": "HALCYON airways"}
    )
    assert renamed.status_code == 422
    same_name = empty_client.patch(
        f"/api/organizations/{first['id']}", json={"name": "Halcyon Airways"}
    )
    assert same_name.status_code == 200


def test_field_errors_in_the_spec_shape(empty_client) -> None:
    response = empty_client.post("/api/organizations", json={"name": "   ", "website": "x" * 301})
    assert response.status_code == 422
    assert response.json() == {
        "detail": [
            {"field": "name", "message": "Enter a name"},
            {"field": "website", "message": "Use 300 characters or fewer"},
        ]
    }
    missing = empty_client.post("/api/organizations", json={})
    assert missing.json() == {"detail": [{"field": "name", "message": "Enter a name"}]}


def test_null_name_is_refused_on_update(empty_client) -> None:
    org = make_org(empty_client)
    response = empty_client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert response.json() == {"detail": [{"field": "name", "message": "Enter a name"}]}


def test_missing_record_is_404(empty_client) -> None:
    for method, path in [
        ("get", "/api/organizations/999"),
        ("patch", "/api/organizations/999"),
        ("delete", "/api/organizations/999"),
        ("get", "/api/organizations/999/delete-check"),
    ]:
        response = getattr(empty_client, method)(
            path, **({"json": {}} if method == "patch" else {})
        )
        assert response.status_code == 404
        assert response.json() == {
            "detail": "This organization doesn't exist. It may have been deleted."
        }


def test_detail_lists_contacts_and_deals_with_figures(empty_client) -> None:
    org = make_org(empty_client)
    make_contact(empty_client, "Zoe Adams", organization_id=org["id"])
    make_contact(empty_client, "adam Brown", organization_id=org["id"])
    make_deal(empty_client, org["id"], "Open one", stage="proposal", value_usd=200_000)
    make_deal(
        empty_client, org["id"], "Open two", stage="new", value_usd=50_000, probability_pct=20
    )
    make_deal(empty_client, org["id"], "Won one", stage="won", value_usd=75_000)
    make_deal(empty_client, org["id"], "Lost one", stage="lost", value_usd=40_000)

    detail = empty_client.get(f"/api/organizations/{org['id']}").json()

    assert [c["name"] for c in detail["contacts"]] == ["adam Brown", "Zoe Adams"]
    assert [d["name"] for d in detail["deals"]] == ["Open two", "Open one", "Won one", "Lost one"]
    assert detail["figures"] == {
        "open_pipeline_usd": 250_000,
        "expected_revenue_usd": 110_000,
        "revenue_won_usd": 75_000,
    }


def test_figures_in_the_sample_data(client) -> None:
    bramblewood = client.get("/api/organizations/2").json()
    assert bramblewood["name"] == "Bramblewood Air"
    assert len(bramblewood["contacts"]) == 4
    assert len(bramblewood["deals"]) == 3
    assert bramblewood["figures"]["open_pipeline_usd"] == 285_000
    assert bramblewood["figures"]["revenue_won_usd"] == 75_000
