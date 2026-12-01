"""Search, sort and paging on every list, and the contacts and Deals filters."""

import pytest

from backend.tests.conftest import make_contact, make_deal, make_org


def names(response) -> list[str]:
    assert response.status_code == 200, response.text
    return [item["name"] for item in response.json()["items"]]


@pytest.fixture
def orgs(empty_client) -> dict:
    created = {}
    for name, industry, website in [
        ("bravo Air", "Airline", "https://bravo.example"),
        ("Alpha Leasing", "Aircraft leasing", None),
        ("Charlie 100% MRO", "MRO", "https://charlie.example"),
    ]:
        created[name] = make_org(empty_client, name, industry=industry, website=website)
    return created


def test_organizations_search_covers_name_industry_and_website(empty_client, orgs) -> None:
    assert names(empty_client.get("/api/organizations?q=ALPHA")) == ["Alpha Leasing"]
    assert names(empty_client.get("/api/organizations?q=leasing")) == ["Alpha Leasing"]
    assert names(empty_client.get("/api/organizations?q=bravo.example")) == ["bravo Air"]
    assert names(empty_client.get("/api/organizations?q=100%25")) == ["Charlie 100% MRO"]
    assert names(empty_client.get("/api/organizations?q=0%25 M")) == ["Charlie 100% MRO"]
    assert names(empty_client.get("/api/organizations?q=_")) == []


def test_organizations_sort_ignores_case_and_puts_empty_values_last(empty_client, orgs) -> None:
    assert names(empty_client.get("/api/organizations")) == [
        "Alpha Leasing",
        "bravo Air",
        "Charlie 100% MRO",
    ]
    assert names(empty_client.get("/api/organizations?dir=desc")) == [
        "Charlie 100% MRO",
        "bravo Air",
        "Alpha Leasing",
    ]
    for direction in ("asc", "desc"):
        listed = names(empty_client.get(f"/api/organizations?sort=website&dir={direction}"))
        assert listed[-1] == "Alpha Leasing"


def test_organizations_counts_and_numeric_sorts(empty_client, orgs) -> None:
    alpha = orgs["Alpha Leasing"]["id"]
    make_contact(empty_client, organization_id=alpha)
    make_deal(empty_client, alpha, "Open", stage="proposal", value_usd=300_000)
    make_deal(empty_client, alpha, "Closed", stage="won", value_usd=900_000)
    make_deal(empty_client, orgs["bravo Air"]["id"], "Small", value_usd=50_000)

    items = empty_client.get("/api/organizations?sort=open_pipeline_usd&dir=desc").json()["items"]

    assert [(i["name"], i["open_pipeline_usd"]) for i in items] == [
        ("Alpha Leasing", 300_000),
        ("bravo Air", 50_000),
        ("Charlie 100% MRO", 0),
    ]
    assert (items[0]["contact_count"], items[0]["open_deal_count"]) == (1, 1)
    by_contacts = names(empty_client.get("/api/organizations?sort=contact_count&dir=desc"))
    assert by_contacts[0] == "Alpha Leasing"


def test_ties_go_by_id_so_paging_is_stable(empty_client) -> None:
    for i in range(30):
        make_org(empty_client, f"Same Industry {i:02d}", industry="Airline")

    pages = [
        empty_client.get(f"/api/organizations?sort=industry&page={p}&page_size=10").json()
        for p in (1, 2, 3)
    ]

    ids = [item["id"] for page in pages for item in page["items"]]
    assert ids == sorted(ids)
    assert pages[0]["total"] == 30
    assert (pages[2]["page"], pages[2]["page_size"]) == (3, 10)


def test_paging_limits_and_bad_parameters(empty_client, orgs) -> None:
    assert empty_client.get("/api/organizations?page_size=2").json()["total"] == 3
    assert len(empty_client.get("/api/organizations?page_size=2&page=2").json()["items"]) == 1
    assert empty_client.get("/api/organizations").json()["page_size"] == 25
    for query in ["page_size=101", "page=0", "sort=nonsense", "dir=up"]:
        response = empty_client.get(f"/api/organizations?{query}")
        assert response.status_code == 422, query


def test_industries_lists_each_industry_once(empty_client, orgs) -> None:
    make_org(empty_client, "Delta Air", industry="Airline")
    assert empty_client.get("/api/industries").json() == ["Aircraft leasing", "Airline", "MRO"]


@pytest.fixture
def people(empty_client, orgs) -> dict:
    alpha = orgs["Alpha Leasing"]["id"]
    return {
        "zoe": make_contact(empty_client, "zoe Lead", status="lead", email="zoe@x.example"),
        "amy": make_contact(
            empty_client,
            "Amy Customer",
            status="customer",
            organization_id=alpha,
            job_title="Head of Asset Management",
        ),
        "max": make_contact(
            empty_client,
            "Max Qualified",
            status="qualified",
            phone="+1 312-555-0177",
            organization_id=alpha,
        ),
    }


def test_contacts_search_covers_email_phone_title_and_organization(empty_client, people) -> None:
    assert names(empty_client.get("/api/contacts?q=x.example")) == ["zoe Lead"]
    assert names(empty_client.get("/api/contacts?q=555-0177")) == ["Max Qualified"]
    assert names(empty_client.get("/api/contacts?q=asset")) == ["Amy Customer"]
    assert names(empty_client.get("/api/contacts?q=alpha")) == ["Amy Customer", "Max Qualified"]


def test_contacts_status_filter_and_counts(empty_client, people) -> None:
    body = empty_client.get("/api/contacts?status=customer").json()
    assert [i["name"] for i in body["items"]] == ["Amy Customer"]
    assert body["status_counts"] == {"lead": 1, "qualified": 1, "customer": 1, "all": 3}
    searched = empty_client.get("/api/contacts?q=alpha").json()
    assert searched["status_counts"] == {"lead": 0, "qualified": 1, "customer": 1, "all": 2}


def test_contacts_sort_by_status_follows_status_order(empty_client, people) -> None:
    assert names(empty_client.get("/api/contacts?sort=status")) == [
        "zoe Lead",
        "Max Qualified",
        "Amy Customer",
    ]
    by_org = names(empty_client.get("/api/contacts?sort=organization_name"))
    assert by_org[-1] == "zoe Lead"


def test_contacts_for_one_organization(empty_client, people, orgs) -> None:
    alpha = orgs["Alpha Leasing"]["id"]
    assert names(empty_client.get(f"/api/contacts?organization_id={alpha}&q=max")) == [
        "Max Qualified"
    ]


@pytest.fixture
def deal_set(empty_client, orgs, people) -> None:
    alpha, bravo = orgs["Alpha Leasing"]["id"], orgs["bravo Air"]["id"]
    make_deal(
        empty_client,
        alpha,
        "Valuation",
        stage="proposal",
        value_usd=200_000,
        contact_id=people["amy"]["id"],
        close_date="2026-12-15",
    )
    make_deal(
        empty_client, bravo, "Fleet plan", stage="new", value_usd=500_000, close_date="2026-11-01"
    )
    make_deal(
        empty_client, bravo, "Won study", stage="won", value_usd=80_000, close_date="2026-10-01"
    )
    make_deal(
        empty_client, alpha, "Lost review", stage="lost", value_usd=60_000, close_date="2026-10-31"
    )


def test_deals_list_fields(empty_client, deal_set) -> None:
    item = empty_client.get("/api/deals?q=valuation").json()["items"][0]
    assert item["organization_name"] == "Alpha Leasing"
    assert item["contact_name"] == "Amy Customer"
    assert item["expected_revenue_usd"] == 100_000
    assert item["is_late"] is False
    late = empty_client.get("/api/deals?q=fleet").json()["items"][0]
    assert late["is_late"] is True


def test_deals_search_covers_organization_and_contact(empty_client, deal_set) -> None:
    assert names(empty_client.get("/api/deals?q=bravo&sort=name")) == ["Fleet plan", "Won study"]
    assert names(empty_client.get("/api/deals?q=amy")) == ["Valuation"]


def test_deals_sorts(empty_client, deal_set) -> None:
    assert names(empty_client.get("/api/deals?sort=stage")) == [
        "Fleet plan",
        "Valuation",
        "Won study",
        "Lost review",
    ]
    assert names(empty_client.get("/api/deals?sort=expected_revenue_usd&dir=desc")) == [
        "Valuation",
        "Won study",
        "Fleet plan",
        "Lost review",
    ]
    assert names(empty_client.get("/api/deals?sort=close_date")) == [
        "Won study",
        "Lost review",
        "Fleet plan",
        "Valuation",
    ]


def test_deals_filters(empty_client, deal_set) -> None:
    assert names(empty_client.get("/api/deals?stage=won&stage=lost")) == [
        "Lost review",
        "Won study",
    ]
    october = "close_from=2026-10-01&close_to=2026-10-31"
    assert names(empty_client.get(f"/api/deals?{october}")) == ["Lost review", "Won study"]
    assert names(empty_client.get(f"/api/deals?{october}&stage=won")) == ["Won study"]
    assert names(empty_client.get("/api/deals?reached=won")) == ["Won study"]
    assert empty_client.get("/api/deals?stage=pending").status_code == 422
    assert empty_client.get("/api/deals?reached=lost").status_code == 422
