"""npm run seed, run as `uv run python -m backend.seed` (spec RUN-2)."""

import os
import subprocess
from datetime import UTC, datetime

import sqlalchemy as sa

from backend import config, db
from backend.tables import organizations
from backend.tests.conftest import count, engine_of

SEED_COMMAND = ["uv", "run", "python", "-m", "backend.seed"]


def run_seed(*args: str, answer: str | None = None) -> subprocess.CompletedProcess:
    return subprocess.run(
        [*SEED_COMMAND, *args],
        input=answer,
        capture_output=True,
        text=True,
        cwd=config.REPO_ROOT,
        env=os.environ.copy(),
        timeout=120,
    )


def database_with_one_organization() -> sa.Engine:
    engine = db.make_engine(config.db_path())
    stamp = datetime.now(UTC)
    with engine.begin() as conn:
        db.create_schema(conn)
        conn.execute(
            organizations.insert().values(name="Only Org", created_at=stamp, updated_at=stamp)
        )
    return engine


def organization_count(engine: sa.Engine) -> int:
    with engine.connect() as conn:
        return conn.execute(sa.select(sa.func.count()).select_from(organizations)).scalar_one()


def test_yes_replaces_the_data() -> None:
    engine = database_with_one_organization()

    result = run_seed(answer="yes\n")

    assert result.returncode == 0
    assert result.stdout.startswith(
        "This replaces all data in Accountable with the sample data.\n"
        "Everything in the app now will be deleted.\n"
        "Type yes to continue: "
    )
    assert "Done. Accountable now has the sample data. Refresh the browser to see it." in (
        result.stdout
    )
    assert organization_count(engine) == 15


def test_yes_in_any_case_continues() -> None:
    engine = database_with_one_organization()
    assert run_seed(answer="YES\n").returncode == 0
    assert organization_count(engine) == 15


def test_anything_else_changes_nothing() -> None:
    engine = database_with_one_organization()

    for answer in ["no\n", "y\n", "\n", ""]:
        result = run_seed(answer=answer)
        assert result.returncode == 0
        assert result.stdout.rstrip().endswith("Cancelled. Nothing was changed.")
        assert organization_count(engine) == 1


def test_yes_flag_skips_the_question() -> None:
    engine = database_with_one_organization()

    result = run_seed("--yes")

    assert "Type yes" not in result.stdout
    assert result.stdout.strip() == (
        "Done. Accountable now has the sample data. Refresh the browser to see it."
    )
    assert organization_count(engine) == 15


def test_works_while_the_app_is_running(empty_client) -> None:
    assert count(empty_client, organizations) == 0

    result = run_seed("--yes")

    assert result.returncode == 0
    assert count(empty_client, organizations) == 15
    with engine_of(empty_client).connect() as conn:
        assert conn.execute(sa.text("PRAGMA journal_mode")).scalar_one() == "wal"
