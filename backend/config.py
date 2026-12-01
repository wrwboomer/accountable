"""Settings from environment variables, and the app's idea of "today"."""

import os
from datetime import UTC, date, datetime
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"


def db_path() -> Path:
    """The database file. Tests point ACCOUNTABLE_DB_PATH at their own file."""
    return Path(os.environ.get("ACCOUNTABLE_DB_PATH") or DEFAULT_DB_PATH)


def test_mode() -> bool:
    """True when ACCOUNTABLE_TEST_MODE=1, which turns on the test reset endpoint."""
    return os.environ.get("ACCOUNTABLE_TEST_MODE") == "1"


def today() -> date:
    """The computer's local date, or ACCOUNTABLE_TODAY (YYYY-MM-DD) when it's set."""
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        return date.fromisoformat(fixed)
    return date.today()


def now() -> datetime:
    """The current time in UTC, on the local date that today() returns.

    When ACCOUNTABLE_TODAY is set, the local time of day is kept and the date is
    replaced, so every timestamp the app writes agrees with "today" in tests.
    """
    local = datetime.now().astimezone()
    if os.environ.get("ACCOUNTABLE_TODAY"):
        local = local.replace(year=today().year, month=today().month, day=today().day)
    return local.astimezone(UTC).replace(microsecond=0)
