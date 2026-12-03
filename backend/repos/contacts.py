"""Reads and writes for contacts, including their status changes."""

from typing import Literal

import sqlalchemy as sa

from backend import config, db, records, rules
from backend.tables import activities, changes, contacts, deals, organizations


def get(conn: sa.Connection, contact_id: int) -> dict | None:
    row = conn.execute(sa.select(contacts).where(contacts.c.id == contact_id)).mappings().first()
    return dict(row) if row else None


def create(conn: sa.Connection, values: dict) -> int:
    now = config.now()
    result = conn.execute(contacts.insert().values(**values, created_at=now, updated_at=now))
    return records.new_id(result)


def record_status_change(
    conn: sa.Connection, contact_id: int, from_status: str, to_status: str
) -> None:
    conn.execute(
        changes.insert().values(
            kind="status",
            contact_id=contact_id,
            from_value=from_status,
            to_value=to_status,
            changed_at=config.now(),
        )
    )


def update(conn: sa.Connection, contact_id: int, values: dict) -> None:
    """Applies the main-contact rule (Decision 5) and records any status change."""
    current = records.found(get(conn, contact_id))
    if "organization_id" in values and values["organization_id"] != current["organization_id"]:
        # A main contact must work at the deal's organization, so leaving it ends that role.
        conn.execute(deals.update().where(deals.c.contact_id == contact_id).values(contact_id=None))
    if "status" in values and values["status"] != current["status"]:
        record_status_change(conn, contact_id, current["status"], values["status"])
    conn.execute(
        contacts.update()
        .where(contacts.c.id == contact_id)
        .values(**values, updated_at=config.now())
    )


def make_customer(conn: sa.Connection, contact_id: int | None) -> dict | None:
    """On a win, a main contact who isn't a customer becomes one. Returns who changed, if anyone."""
    if contact_id is None:
        return None
    contact = records.found(get(conn, contact_id))
    if contact["status"] == "customer":
        return None
    update(conn, contact_id, {"status": "customer"})
    return {"id": contact_id, "name": contact["name"], "from_status": contact["status"]}


def detail(conn: sa.Connection, contact_id: int) -> dict | None:
    """The contact with their organization and the deals where they're the main contact."""
    contact = get(conn, contact_id)
    if contact is None:
        return None
    org = None
    if contact["organization_id"] is not None:
        row = (
            conn.execute(
                sa.select(
                    organizations.c.id,
                    organizations.c.name,
                    organizations.c.industry,
                    organizations.c.website,
                ).where(organizations.c.id == contact["organization_id"])
            )
            .mappings()
            .one()
        )
        org = dict(row)
    today = config.today()
    main_contact_deals = [
        {**row, "is_late": rules.is_late(row["stage"], row["close_date"], today)}
        for row in conn.execute(
            sa.select(
                deals.c.id, deals.c.name, deals.c.stage, deals.c.value_usd, deals.c.close_date
            ).where(deals.c.contact_id == contact_id)
        ).mappings()
    ]
    main_contact_deals.sort(key=lambda d: (rules.STAGE_ORDER[d["stage"]], d["close_date"], d["id"]))
    return {**contact, "organization": org, "deals": main_contact_deals}


def delete_check(conn: sa.Connection, contact_id: int) -> dict:
    deal_count = conn.execute(
        sa.select(sa.func.count()).where(deals.c.contact_id == contact_id)
    ).scalar_one()
    activity_count = conn.execute(
        sa.select(sa.func.count()).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    return {"deal_count": deal_count, "activity_count": activity_count}


def delete(conn: sa.Connection, contact_id: int) -> None:
    conn.execute(contacts.delete().where(contacts.c.id == contact_id))


def works_at(conn: sa.Connection, contact_id: int, org_id: int) -> bool:
    row = conn.execute(
        sa.select(contacts.c.organization_id).where(contacts.c.id == contact_id)
    ).first()
    return row is not None and row.organization_id == org_id


Sort = Literal["name", "status", "organization_name", "job_title", "email", "phone"]
STATUS_ORDER = {status: index for index, status in enumerate(rules.STATUS_IDS)}


def list_page(
    conn: sa.Connection,
    q: str | None,
    status: str | None,
    organization_id: int | None,
    sort: Sort,
    descending: bool,
    page: int,
    page_size: int,
) -> dict:
    """Contacts with their organization's name, and the count for each status."""
    base = sa.select(
        contacts.c.id,
        contacts.c.name,
        contacts.c.status,
        contacts.c.organization_id,
        organizations.c.name.label("organization_name"),
        contacts.c.job_title,
        contacts.c.email,
        contacts.c.phone,
    ).select_from(
        contacts.outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
    )
    condition = db.search_filter(
        q,
        contacts.c.name,
        contacts.c.email,
        contacts.c.phone,
        contacts.c.job_title,
        organizations.c.name,
    )
    if condition is not None:
        base = base.where(condition)
    if organization_id is not None:
        base = base.where(contacts.c.organization_id == organization_id)

    counted = base.subquery()
    by_status: dict[str, int] = {
        row[0]: row[1]
        for row in conn.execute(
            sa.select(counted.c.status, sa.func.count()).group_by(counted.c.status)
        )
    }
    status_counts = {s: by_status.get(s, 0) for s in rules.STATUS_IDS}
    status_counts["all"] = sum(by_status.values())

    query = base.where(contacts.c.status == status) if status else base
    if sort == "status":
        order = db.value_order(sa.case(STATUS_ORDER, value=contacts.c.status), descending)
    elif sort == "organization_name":
        order = db.text_order(organizations.c.name, descending)
    else:
        order = db.text_order(contacts.c[sort], descending)
    result = db.fetch_page(conn, query, [order, contacts.c.id], page, page_size)
    return {**result, "status_counts": status_counts}
