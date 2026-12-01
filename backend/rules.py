"""Stage facts and the business rules, as pure functions with no database access."""

from dataclasses import dataclass
from datetime import date, timedelta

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

NEW_DEAL_DAYS_TO_CLOSE = 30  # A new open deal is expected to close 30 days out (spec BR-3).
UPCOMING_FOLLOW_UP_DAYS = 7  # Follow-ups due within 7 days count as upcoming (spec BR-7).


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


@dataclass(frozen=True)
class StageChange:
    """The effects of moving a deal from one stage to another (spec BR-2)."""

    probability_pct: int
    close_date: date
    saved_expected_close_date: date | None
    makes_customer: bool


def stage_change(
    *,
    from_stage: str,
    to_stage: str,
    close_date: date,
    saved_expected_close_date: date | None,
    today: date,
    probability_pct: int | None = None,
    requested_close_date: date | None = None,
) -> StageChange:
    """Works out the probability, close date and saved date after a stage change.

    The deal form sends its own probability and close date, which win over the automatic
    values. A board move sends neither, so it always gets the automatic values.
    """
    saved = saved_expected_close_date
    new_close = close_date
    if is_open(from_stage) and not is_open(to_stage):
        saved = close_date
        new_close = today
    elif not is_open(from_stage) and not is_open(to_stage):
        new_close = today
    elif not is_open(from_stage) and is_open(to_stage) and saved is not None:
        new_close = saved
        saved = None
    if requested_close_date is not None:
        new_close = requested_close_date
    probability = probability_pct if probability_pct is not None else USUAL_PROBABILITY[to_stage]
    return StageChange(probability, new_close, saved, to_stage == "won")


def new_deal_defaults(stage: str, today: date) -> tuple[int, date]:
    """The probability and close date a new deal starts with (spec BR-3)."""
    if is_open(stage):
        return USUAL_PROBABILITY[stage], today + timedelta(days=NEW_DEAL_DAYS_TO_CLOSE)
    return USUAL_PROBABILITY[stage], today


def is_late(stage: str, close_date: date, today: date) -> bool:
    """An open deal whose close date is before today (spec BR-6)."""
    return is_open(stage) and close_date < today


def expected_revenue(value_usd: int, probability_pct: int) -> float:
    """Value times probability, exact. Rounded only for display (spec BR-6)."""
    return value_usd * probability_pct / 100


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """'overdue', 'upcoming' (today to 7 days out), 'later', or None when there's nothing due."""
    if follow_up_date is None or done:
        return None
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=UPCOMING_FOLLOW_UP_DAYS):
        return "upcoming"
    return "later"


PIPELINE_CLOSED_DAYS = 90  # The board shows Won and Lost deals closed in the past 90 days.


def past_12_months(today: date) -> list[tuple[date, date]]:
    """The current calendar month and the 11 before it, oldest first, as (first, last) days."""
    months = []
    year, month = today.year, today.month
    for _ in range(12):
        first = date(year, month, 1)
        next_first = date(year + (month == 12), month % 12 + 1, 1)
        months.append((first, next_first - timedelta(days=1)))
        year, month = (year - 1, 12) if month == 1 else (year, month - 1)
    return months[::-1]
