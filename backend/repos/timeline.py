"""Timelines for deals, contacts and organizations, and the dashboard's recent activity (BR-8, D7).

Every timeline is one query over activities, stage changes and status changes, newest first.
"""

from datetime import date
from typing import Literal

import sqlalchemy as sa

from backend import config, rules
from backend.tables import UTCDateTime, activities, changes, contacts, deals

Scope = Literal["deal", "contact", "organization", "all"]


def _null(type_: type[sa.types.TypeEngine]) -> sa.ColumnElement:
    return sa.cast(sa.null(), type_)


def _entries(scope: Scope, record_id: int | None) -> sa.Subquery:
    """All entries for one record (or the whole app), as one union with the same columns."""
    deals_of_org = sa.select(deals.c.id).where(deals.c.organization_id == record_id)
    contacts_of_org = sa.select(contacts.c.id).where(contacts.c.organization_id == record_id)
    deals_of_contact = sa.select(deals.c.id).where(deals.c.contact_id == record_id)

    activity_rows = sa.select(
        sa.literal("activity").label("kind"),
        activities.c.id,
        activities.c.occurred_at.label("at"),
        activities.c.type.label("activity_type"),
        activities.c.description,
        activities.c.follow_up_date,
        activities.c.follow_up_done,
        _null(sa.String).label("from_value"),
        _null(sa.String).label("to_value"),
        activities.c.contact_id,
        contacts.c.name.label("contact_name"),
        activities.c.deal_id,
        deals.c.name.label("deal_name"),
    ).select_from(
        activities.outerjoin(contacts, contacts.c.id == activities.c.contact_id).outerjoin(
            deals, deals.c.id == activities.c.deal_id
        )
    )
    stage_rows = (
        sa.select(
            sa.literal("stage").label("kind"),
            changes.c.id,
            changes.c.changed_at.label("at"),
            _null(sa.String),
            _null(sa.Text),
            _null(sa.Date),
            _null(sa.Boolean),
            changes.c.from_value,
            changes.c.to_value,
            _null(sa.Integer),
            _null(sa.String),
            changes.c.deal_id,
            deals.c.name,
        )
        .select_from(changes.join(deals, deals.c.id == changes.c.deal_id))
        .where(changes.c.kind == "stage")
    )
    status_rows = (
        sa.select(
            sa.literal("status").label("kind"),
            changes.c.id,
            changes.c.changed_at.label("at"),
            _null(sa.String),
            _null(sa.Text),
            _null(sa.Date),
            _null(sa.Boolean),
            changes.c.from_value,
            changes.c.to_value,
            changes.c.contact_id,
            contacts.c.name,
            _null(sa.Integer),
            _null(sa.String),
        )
        .select_from(changes.join(contacts, contacts.c.id == changes.c.contact_id))
        .where(changes.c.kind == "status")
    )

    parts: list[sa.Select] = []
    if scope == "deal":
        parts = [
            activity_rows.where(activities.c.deal_id == record_id),
            stage_rows.where(changes.c.deal_id == record_id),
        ]
    elif scope == "contact":
        # A deal's activities follow its current main contact; its stage changes don't show.
        parts = [
            activity_rows.where(
                sa.or_(
                    activities.c.contact_id == record_id,
                    activities.c.deal_id.in_(deals_of_contact),
                )
            ),
            status_rows.where(changes.c.contact_id == record_id),
        ]
    elif scope == "organization":
        parts = [
            activity_rows.where(
                sa.or_(
                    activities.c.contact_id.in_(contacts_of_org),
                    activities.c.deal_id.in_(deals_of_org),
                )
            ),
            stage_rows.where(changes.c.deal_id.in_(deals_of_org)),
            status_rows.where(changes.c.contact_id.in_(contacts_of_org)),
        ]
    else:
        parts = [activity_rows, stage_rows, status_rows]
    return sa.union_all(*parts).subquery()


def _entry(row: sa.RowMapping, today: date) -> dict:
    contact = {"id": row["contact_id"], "name": row["contact_name"]} if row["contact_id"] else None
    deal = {"id": row["deal_id"], "name": row["deal_name"]} if row["deal_id"] else None
    entry = {
        "kind": row["kind"],
        "id": row["id"],
        "at": row["at"],
        "contact": contact,
        "deal": deal,
    }
    if row["kind"] == "activity":
        entry["activity"] = {
            "type": row["activity_type"],
            "description": row["description"],
            "follow_up_date": row["follow_up_date"],
            "follow_up_done": bool(row["follow_up_done"]),
            "follow_up_state": rules.follow_up_state(
                row["follow_up_date"], bool(row["follow_up_done"]), today
            ),
        }
    else:
        entry["from"] = row["from_value"]
        entry["to"] = row["to_value"]
    return entry


def timeline(
    conn: sa.Connection, scope: Scope, record_id: int | None, limit: int, cursor: int = 0
) -> dict:
    """Entries newest first, ties to the newest id first: {items, next_cursor}.

    The cursor is the number of entries already loaded.
    """
    entries = _entries(scope, record_id)
    # The union loses the column's type, so timestamps are read back as UTC explicitly.
    at = sa.type_coerce(entries.c.at, UTCDateTime)
    rows = conn.execute(
        sa.select(*[c for c in entries.c if c.name != "at"], at.label("at"))
        .order_by(entries.c.at.desc(), entries.c.id.desc(), entries.c.kind)
        .limit(limit + 1)
        .offset(cursor)
    ).mappings()
    today = config.today()
    items = [_entry(row, today) for row in rows]
    more = len(items) > limit
    return {"items": items[:limit], "next_cursor": str(cursor + limit) if more else None}
