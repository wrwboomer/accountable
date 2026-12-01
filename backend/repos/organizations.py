"""Reads and writes for organizations."""

import sqlalchemy as sa

from backend import config, rules
from backend.tables import activities, contacts, deals, organizations


def name_taken(conn: sa.Connection, name: str, exclude_id: int | None = None) -> bool:
    """Names are unique ignoring case and outer spaces (Decision 10)."""
    query = sa.select(organizations.c.id).where(
        sa.func.lower(organizations.c.name) == name.strip().lower()
    )
    if exclude_id is not None:
        query = query.where(organizations.c.id != exclude_id)
    return conn.execute(query).first() is not None


def exists(conn: sa.Connection, org_id: int) -> bool:
    return (
        conn.execute(sa.select(organizations.c.id).where(organizations.c.id == org_id)).first()
        is not None
    )


def get(conn: sa.Connection, org_id: int) -> dict | None:
    row = (
        conn.execute(sa.select(organizations).where(organizations.c.id == org_id))
        .mappings()
        .first()
    )
    return dict(row) if row else None


def create(conn: sa.Connection, values: dict) -> int:
    now = config.now()
    result = conn.execute(organizations.insert().values(**values, created_at=now, updated_at=now))
    return result.inserted_primary_key[0]


def update(conn: sa.Connection, org_id: int, values: dict) -> None:
    conn.execute(
        organizations.update()
        .where(organizations.c.id == org_id)
        .values(**values, updated_at=config.now())
    )


def detail(conn: sa.Connection, org_id: int) -> dict | None:
    """The organization with its contacts, its deals and its figures."""
    org = get(conn, org_id)
    if org is None:
        return None
    today = config.today()
    org_contacts = conn.execute(
        sa.select(contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.status)
        .where(contacts.c.organization_id == org_id)
        .order_by(sa.func.lower(contacts.c.name), contacts.c.id)
    ).mappings()
    org_deals = [
        {
            **row,
            "is_late": rules.is_late(row["stage"], row["close_date"], today),
            "expected_revenue_usd": rules.expected_revenue(
                row["value_usd"], row["probability_pct"]
            ),
        }
        for row in conn.execute(
            sa.select(
                deals.c.id,
                deals.c.name,
                deals.c.stage,
                deals.c.value_usd,
                deals.c.probability_pct,
                deals.c.close_date,
            ).where(deals.c.organization_id == org_id)
        ).mappings()
    ]
    org_deals.sort(key=lambda d: (rules.STAGE_ORDER[d["stage"]], d["close_date"], d["id"]))
    open_deals = [d for d in org_deals if rules.is_open(d["stage"])]
    return {
        **org,
        "contacts": [dict(c) for c in org_contacts],
        "deals": org_deals,
        "figures": {
            "open_pipeline_usd": sum(d["value_usd"] for d in open_deals),
            "expected_revenue_usd": sum(d["expected_revenue_usd"] for d in open_deals),
            "revenue_won_usd": sum(d["value_usd"] for d in org_deals if d["stage"] == "won"),
        },
    }


def deals_with_activity_counts(conn: sa.Connection, org_id: int) -> list[dict]:
    activity_count = (
        sa.select(sa.func.count())
        .where(activities.c.deal_id == deals.c.id)
        .correlate(deals)
        .scalar_subquery()
    )
    rows = conn.execute(
        sa.select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.value_usd,
            deals.c.close_date,
            activity_count.label("activity_count"),
        )
        .where(deals.c.organization_id == org_id)
        .order_by(sa.func.lower(deals.c.name), deals.c.id)
    ).mappings()
    return [dict(r) for r in rows]


def delete_check(conn: sa.Connection, org_id: int) -> dict:
    contact_count = conn.execute(
        sa.select(sa.func.count()).where(contacts.c.organization_id == org_id)
    ).scalar_one()
    return {"contact_count": contact_count, "deals": deals_with_activity_counts(conn, org_id)}


def delete(conn: sa.Connection, org_id: int) -> None:
    conn.execute(organizations.delete().where(organizations.c.id == org_id))
