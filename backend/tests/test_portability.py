"""The backend only uses queries Postgres can also run, so a move to Supabase stays simple."""

import re
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
SOURCES = sorted(p for p in BACKEND.rglob("*.py") if "tests" not in p.parts)
SQLITE_ONLY_FUNCTIONS = ["strftime", "julianday", "group_concat", "ifnull", "printf", "instr"]


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def test_sources_found() -> None:
    assert BACKEND / "db.py" in SOURCES
    assert len(SOURCES) > 5


def test_no_raw_sql() -> None:
    for path in SOURCES:
        assert not re.search(r"\b(sa|sqlalchemy)\.text\(|import[^\n]*\btext\b", read(path)), path


def test_sqlite_settings_only_in_db_py() -> None:
    for path in SOURCES:
        if path.name == "db.py":
            continue
        source = read(path)
        assert "PRAGMA" not in source, path
        assert "sqlite" not in source.lower(), path


def test_no_sqlite_only_functions() -> None:
    pattern = re.compile(r"func\.(" + "|".join(SQLITE_ONLY_FUNCTIONS) + r")\b")
    for path in SOURCES:
        assert not pattern.search(read(path)), path
