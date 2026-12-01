"""Every kind of stage change, one row each, and the late and follow-up tests at their edges."""

from datetime import date, timedelta

import pytest

from backend import rules

TODAY = date(2026, 11, 30)
EXPECTED = date(2026, 12, 20)  # The deal's expected close date while open.
SAVED = date(2027, 1, 15)  # An expected close date saved when the deal closed.
CLOSED_ON = date(2026, 10, 5)  # When a closed deal closed.


# from stage, to stage, close date, saved date, probability sent, close date sent,
# then the expected probability, close date and saved date.
STAGE_CHANGES = [
    # Open to open: probability resets, dates stay.
    ("new", "qualified", EXPECTED, None, None, None, 25, EXPECTED, None),
    ("proposal", "negotiation", EXPECTED, None, None, None, 75, EXPECTED, None),
    ("negotiation", "new", EXPECTED, None, None, None, 10, EXPECTED, None),
    # A probability sent with the change (the deal form) is kept.
    ("qualified", "proposal", EXPECTED, None, 45, None, 45, EXPECTED, None),
    # Open to Won or Lost: the expected date is saved and the close date becomes today.
    ("negotiation", "won", EXPECTED, None, None, None, 100, TODAY, EXPECTED),
    ("proposal", "lost", EXPECTED, None, None, None, 0, TODAY, EXPECTED),
    # Won to Lost and Lost to Won: the close date becomes today and the saved date is kept.
    ("won", "lost", CLOSED_ON, SAVED, None, None, 0, TODAY, SAVED),
    ("lost", "won", CLOSED_ON, SAVED, None, None, 100, TODAY, SAVED),
    # Won or Lost to an open stage: the saved date comes back and is cleared.
    ("won", "negotiation", CLOSED_ON, SAVED, None, None, 75, SAVED, None),
    ("lost", "qualified", CLOSED_ON, SAVED, None, None, 25, SAVED, None),
    # Reopening with no saved date (a deal created as Won): the close date stays.
    ("won", "proposal", CLOSED_ON, None, None, None, 50, CLOSED_ON, None),
    # A close date sent with the change (the deal form) wins over today and the saved date.
    (
        "negotiation",
        "won",
        EXPECTED,
        None,
        None,
        date(2026, 11, 28),
        100,
        date(2026, 11, 28),
        EXPECTED,
    ),
    ("won", "new", CLOSED_ON, SAVED, 20, date(2027, 2, 1), 20, date(2027, 2, 1), None),
]


@pytest.mark.parametrize(
    "from_stage, to_stage, close, saved, prob_sent, close_sent, want_prob, want_close, want_saved",
    STAGE_CHANGES,
)
def test_stage_change(
    from_stage, to_stage, close, saved, prob_sent, close_sent, want_prob, want_close, want_saved
) -> None:
    result = rules.stage_change(
        from_stage=from_stage,
        to_stage=to_stage,
        close_date=close,
        saved_expected_close_date=saved,
        today=TODAY,
        probability_pct=prob_sent,
        requested_close_date=close_sent,
    )
    assert (result.probability_pct, result.close_date, result.saved_expected_close_date) == (
        want_prob,
        want_close,
        want_saved,
    )
    assert result.makes_customer == (to_stage == "won")


def test_a_hand_set_probability_is_replaced_at_the_next_move() -> None:
    # The deal had 40% set by hand; the next board move sends no probability.
    result = rules.stage_change(
        from_stage="proposal",
        to_stage="negotiation",
        close_date=EXPECTED,
        saved_expected_close_date=None,
        today=TODAY,
    )
    assert result.probability_pct == 75


@pytest.mark.parametrize(
    "stage, want_probability, want_close",
    [
        ("new", 10, TODAY + timedelta(days=30)),
        ("negotiation", 75, TODAY + timedelta(days=30)),
        ("won", 100, TODAY),
        ("lost", 0, TODAY),
    ],
)
def test_new_deal_defaults(stage, want_probability, want_close) -> None:
    assert rules.new_deal_defaults(stage, TODAY) == (want_probability, want_close)


@pytest.mark.parametrize(
    "stage, close, late",
    [
        ("proposal", TODAY - timedelta(days=1), True),
        ("proposal", TODAY, False),
        ("proposal", TODAY + timedelta(days=1), False),
        ("won", TODAY - timedelta(days=10), False),
        ("lost", TODAY - timedelta(days=10), False),
    ],
)
def test_late_at_the_edges(stage, close, late) -> None:
    assert rules.is_late(stage, close, TODAY) is late


@pytest.mark.parametrize(
    "days_from_today, done, state",
    [
        (-1, False, "overdue"),
        (0, False, "upcoming"),
        (7, False, "upcoming"),
        (8, False, "later"),
        (-1, True, None),
        (0, True, None),
        (None, False, None),
    ],
)
def test_follow_up_state_at_the_edges(days_from_today, done, state) -> None:
    follow_up = None if days_from_today is None else TODAY + timedelta(days=days_from_today)
    assert rules.follow_up_state(follow_up, done, TODAY) == state


def test_expected_revenue_is_exact() -> None:
    assert rules.expected_revenue(12_345, 33) == pytest.approx(4_073.85)
    assert rules.expected_revenue(160_000, 75) == 120_000


def test_past_12_months_is_the_current_month_and_the_11_before_it() -> None:
    months = rules.past_12_months(TODAY)
    assert len(months) == 12
    assert months[0] == (date(2025, 12, 1), date(2025, 12, 31))
    assert months[2] == (date(2026, 2, 1), date(2026, 2, 28))
    assert months[-1] == (date(2026, 11, 1), date(2026, 11, 30))
    january = rules.past_12_months(date(2027, 1, 1))
    assert january[0][0] == date(2026, 2, 1) and january[-1] == (
        date(2027, 1, 1),
        date(2027, 1, 31),
    )
