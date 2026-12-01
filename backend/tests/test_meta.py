from fastapi.testclient import TestClient

from backend.main import create_app


def test_meta_returns_today_stages_statuses_and_activity_types(monkeypatch) -> None:
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-11-30")
    client = TestClient(create_app())

    body = client.get("/api/meta").json()

    assert body["today"] == "2026-11-30"
    assert [(s["id"], s["probability_pct"]) for s in body["stages"]] == [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ]
    assert [s["open"] for s in body["stages"]] == [True, True, True, True, False, False]
    assert [s["id"] for s in body["statuses"]] == ["lead", "qualified", "customer"]
    assert [t["id"] for t in body["activity_types"]] == ["note", "call", "email"]
