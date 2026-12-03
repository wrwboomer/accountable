"""Small helpers for records the code knows are there."""

import sqlalchemy as sa


def found(record: dict | None) -> dict:
    """A record the caller has already checked exists, or has just written."""
    if record is None:
        raise LookupError("The record doesn't exist")
    return record


def new_id(result: sa.CursorResult) -> int:
    """The id of the row an insert has just written."""
    key = result.inserted_primary_key
    if key is None:
        raise LookupError("The insert returned no id")
    return key[0]
