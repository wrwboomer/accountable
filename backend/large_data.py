"""The large data set for performance tests: 5,000 of each record, with stage histories (SD-2)."""

import random
from datetime import UTC, timedelta

import sqlalchemy as sa

from backend import config, rules
from backend.tables import activities, changes, contacts, deals, organizations

SEED = 5000
COUNT = 5000

PREFIXES = [
    "Atlas",
    "Beacon",
    "Cobalt",
    "Delta",
    "Ember",
    "Falcon",
    "Granite",
    "Harbor",
    "Ion",
    "Juniper",
    "Keystone",
    "Lumen",
    "Mariner",
    "Nimbus",
    "Orion",
    "Pinnacle",
    "Quill",
    "Ridge",
    "Summit",
    "Tern",
    "Upland",
    "Vector",
    "Willow",
    "Zephyr",
]
SUFFIXES = [
    "Air",
    "Airways",
    "Aviation",
    "Leasing",
    "Aero Services",
    "Cargo",
    "Jets",
    "Capital",
    "Technics",
    "Airport",
]
INDUSTRIES = [
    "Airline",
    "Aircraft leasing",
    "Engine leasing",
    "MRO",
    "Airport",
    "Business aviation",
    "Aviation finance",
]
FIRST = [
    "Ava",
    "Ben",
    "Carla",
    "Dev",
    "Erin",
    "Felix",
    "Gina",
    "Hugo",
    "Iris",
    "Jon",
    "Kara",
    "Liam",
    "Maya",
    "Nate",
    "Olga",
    "Paul",
    "Quinn",
    "Rita",
    "Sam",
    "Tara",
    "Uma",
    "Vic",
    "Wes",
    "Yara",
]
LAST = [
    "Abbott",
    "Barnes",
    "Chen",
    "Diaz",
    "Evans",
    "Foster",
    "Garcia",
    "Hale",
    "Ito",
    "Jensen",
    "Khan",
    "Lopez",
    "Mills",
    "Nolan",
    "Ortega",
    "Park",
    "Reyes",
    "Shaw",
    "Tran",
    "Underwood",
    "Vance",
    "Wong",
    "Young",
    "Zimmer",
]
TITLES = [
    "VP Network Planning",
    "Director of Fleet Planning",
    "Head of Asset Management",
    "Chief Financial Officer",
    "Technical Director",
    "Airport Director",
    "Analyst",
]
TOPICS = [
    "Fleet planning study",
    "Portfolio valuation",
    "Lease return review",
    "Maintenance reserve analysis",
    "Route profitability review",
    "Mission analysis",
    "Operating cost benchmark",
    "Due diligence",
    "Hangar capacity study",
    "Traffic forecast",
]


def load(conn: sa.Connection) -> None:
    """Writes the large data set. The record tables must be empty."""
    rng = random.Random(SEED)
    today = config.today()
    now = config.now()
    stamp = now - timedelta(days=400)

    conn.execute(
        organizations.insert(),
        [
            {
                "id": i,
                "name": f"{rng.choice(PREFIXES)} {rng.choice(SUFFIXES)} {i:04d}",
                "industry": rng.choice(INDUSTRIES),
                "website": f"https://www.org{i}.example",
                "notes": None,
                "created_at": stamp,
                "updated_at": stamp,
            }
            for i in range(1, COUNT + 1)
        ],
    )

    contact_rows = []
    for i in range(1, COUNT + 1):
        first, last = rng.choice(FIRST), rng.choice(LAST)
        contact_rows.append(
            {
                "id": i,
                "name": f"{first} {last} {i}",
                "job_title": rng.choice(TITLES),
                "email": f"{first}.{last}{i}@org{i}.example".lower(),
                "phone": f"+1 312-555-{100 + i % 100:04d}",
                "organization_id": i if i % 10 else None,
                "status": rng.choice(rules.STATUS_IDS),
                "created_at": stamp,
                "updated_at": stamp,
            }
        )
    conn.execute(contacts.insert(), contact_rows)

    deal_rows, change_rows = [], []
    positions = dict.fromkeys(rules.STAGE_IDS, 0)
    for i in range(1, COUNT + 1):
        # The first 1,000 deals are New, so one column holds over 1,000 cards for the board tests.
        stage = "new" if i <= 1000 else rng.choice(rules.STAGE_IDS)
        org_id = rng.randint(1, COUNT)
        contact_id = org_id if org_id % 10 else None
        if stage in rules.CLOSED_STAGES:
            close_date = today - timedelta(days=rng.randint(0, 400))
        else:
            close_date = today + timedelta(days=rng.randint(-30, 120))
        deal_rows.append(
            {
                "id": i,
                "name": f"{rng.choice(TOPICS)} {i}",
                "organization_id": org_id,
                "contact_id": contact_id,
                "stage": stage,
                "value_usd": rng.randint(5, 100) * 5_000,
                "probability_pct": rules.USUAL_PROBABILITY[stage],
                "close_date": close_date,
                "saved_expected_close_date": close_date if stage in rules.CLOSED_STAGES else None,
                "position": positions[stage],
                "created_at": stamp,
                "updated_at": stamp,
            }
        )
        positions[stage] += 1

        # A stage history from New to the current stage.
        if stage == "lost":
            path = rules.OPEN_STAGES[: rng.randint(1, 4)] + ["lost"]
        else:
            path = rules.STAGE_IDS[: rules.STAGE_ORDER[stage] + 1]
        for step, (from_stage, to_stage) in enumerate(zip(path, path[1:], strict=False)):
            change_rows.append(
                {
                    "kind": "stage",
                    "deal_id": i,
                    "contact_id": None,
                    "from_value": from_stage,
                    "to_value": to_stage,
                    "changed_at": stamp + timedelta(days=30 * (step + 1)),
                }
            )
    conn.execute(deals.insert(), deal_rows)
    conn.execute(changes.insert(), change_rows)

    activity_rows = []
    for i in range(1, COUNT + 1):
        on_deal = i % 2 == 0
        occurred = now - timedelta(hours=rng.randint(1, 24 * 180))
        follow_up = today + timedelta(days=rng.randint(-20, 30)) if i % 5 == 0 else None
        activity_rows.append(
            {
                "type": rng.choice(rules.ACTIVITY_TYPE_IDS),
                "deal_id": rng.randint(1, COUNT) if on_deal else None,
                "contact_id": None if on_deal else rng.randint(1, COUNT),
                "description": f"Activity {i}: call notes and next steps.",
                "occurred_at": occurred.astimezone(UTC),
                "follow_up_date": follow_up,
                "follow_up_done": follow_up is not None and i % 3 == 0,
                "created_at": occurred,
                "updated_at": occurred,
            }
        )
    conn.execute(activities.insert(), activity_rows)
