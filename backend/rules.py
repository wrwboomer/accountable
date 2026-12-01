"""Stage facts and the business rules, as pure functions with no database access."""

# The six stages in pipeline order, with each one's usual probability (spec BR-1).
STAGES: list[dict] = [
    {"id": "new", "label": "New", "probability_pct": 10, "open": True},
    {"id": "qualified", "label": "Qualified", "probability_pct": 25, "open": True},
    {"id": "proposal", "label": "Proposal", "probability_pct": 50, "open": True},
    {"id": "negotiation", "label": "Negotiation", "probability_pct": 75, "open": True},
    {"id": "won", "label": "Won", "probability_pct": 100, "open": False},
    {"id": "lost", "label": "Lost", "probability_pct": 0, "open": False},
]
STAGE_IDS = [s["id"] for s in STAGES]
OPEN_STAGES = [s["id"] for s in STAGES if s["open"]]
CLOSED_STAGES = ["won", "lost"]
USUAL_PROBABILITY = {s["id"]: s["probability_pct"] for s in STAGES}
STAGE_ORDER = {stage_id: index for index, stage_id in enumerate(STAGE_IDS)}

STATUSES: list[dict] = [
    {"id": "lead", "label": "Lead"},
    {"id": "qualified", "label": "Qualified"},
    {"id": "customer", "label": "Customer"},
]
STATUS_IDS = [s["id"] for s in STATUSES]

ACTIVITY_TYPES: list[dict] = [
    {"id": "note", "label": "Note"},
    {"id": "call", "label": "Call"},
    {"id": "email", "label": "Email"},
]
ACTIVITY_TYPE_IDS = [t["id"] for t in ACTIVITY_TYPES]
