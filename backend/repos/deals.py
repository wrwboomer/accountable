"""Reads and writes for deals, applying the stage rules."""

import sqlalchemy as sa

from backend import config, rules
from backend.repos import contacts as contacts_repo
from backend.tables import activities, changes, contacts, deals, organizations


def get(conn: sa.Connection, deal_id: int) -> dict | None:
    row = conn.execute(sa.select(deals).where(deals.c.id == deal_id)).mappings().first()
    return dict(row) if row else None


def detail(conn: sa.Connection, deal_id: int) -> dict | None:
    """The deal with its organization, main contact, expected revenue and late flag."""
    row = (
        conn.execute(
            sa.select(
                deals,
                organizations.c.name.label("organization_name"),
                contacts.c.name.label("contact_name"),
            )
            .join(organizations, organizations.c.id == deals.c.organization_id)
            .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
            .where(deals.c.id == deal_id)
        )
        .mappings()
        .first()
    )
    if row is None:
        return None
    deal = dict(row)
    org_name = deal.pop("organization_name")
    contact_name = deal.pop("contact_name")
    deal["organization"] = {"id": deal["organization_id"], "name": org_name}
    deal["contact"] = (
        {"id": deal["contact_id"], "name": contact_name} if deal["contact_id"] else None
    )
    deal["expected_revenue_usd"] = rules.expected_revenue(
        deal["value_usd"], deal["probability_pct"]
    )
    deal["is_late"] = rules.is_late(deal["stage"], deal["close_date"], config.today())
    return deal


def top_position(conn: sa.Connection, stage: str, exclude_id: int | None = None) -> int:
    """A position above every card in the stage's column."""
    query = sa.select(sa.func.min(deals.c.position)).where(deals.c.stage == stage)
    if exclude_id is not None:
        query = query.where(deals.c.id != exclude_id)
    lowest = conn.execute(query).scalar_one()
    return 0 if lowest is None else lowest - 1


def record_stage_change(conn: sa.Connection, deal_id: int, from_stage: str, to_stage: str) -> None:
    conn.execute(
        changes.insert().values(
            kind="stage",
            deal_id=deal_id,
            from_value=from_stage,
            to_value=to_stage,
            changed_at=config.now(),
        )
    )


def create(conn: sa.Connection, values: dict) -> tuple[int, dict | None]:
    """Creates a deal at the top of its column. A deal created as Won makes its contact a customer
    (Decision 6). No stage change is recorded. Returns the id and any contact who became a customer.
    """
    stage = values["stage"]
    probability, close_date = rules.new_deal_defaults(stage, config.today())
    if values.get("probability_pct") is None:
        values["probability_pct"] = probability
    if values.get("close_date") is None:
        values["close_date"] = close_date
    now = config.now()
    deal_id = conn.execute(
        deals.insert().values(
            **values, position=top_position(conn, stage), created_at=now, updated_at=now
        )
    ).inserted_primary_key[0]
    became_customer = (
        contacts_repo.make_customer(conn, values.get("contact_id")) if stage == "won" else None
    )
    return deal_id, became_customer


def change_stage(
    conn: sa.Connection,
    deal: dict,
    to_stage: str,
    *,
    position: int,
    probability_pct: int | None = None,
    requested_close_date=None,
    contact_id: int | None = None,
) -> tuple[dict, dict | None]:
    """The stage rules for one change (BR-2). Returns the values to save and any new customer."""
    effect = rules.stage_change(
        from_stage=deal["stage"],
        to_stage=to_stage,
        close_date=deal["close_date"],
        saved_expected_close_date=deal["saved_expected_close_date"],
        today=config.today(),
        probability_pct=probability_pct,
        requested_close_date=requested_close_date,
    )
    record_stage_change(conn, deal["id"], deal["stage"], to_stage)
    became_customer = (
        contacts_repo.make_customer(conn, contact_id) if effect.makes_customer else None
    )
    values = {
        "stage": to_stage,
        "probability_pct": effect.probability_pct,
        "close_date": effect.close_date,
        "saved_expected_close_date": effect.saved_expected_close_date,
        "position": position,
    }
    return values, became_customer


def update(conn: sa.Connection, deal_id: int, values: dict) -> dict | None:
    """Applies the deal form's changes. Returns any contact who became a customer."""
    deal = get(conn, deal_id)
    contact_id = values.get("contact_id", deal["contact_id"])
    became_customer = None
    new_stage = values.pop("stage", deal["stage"])
    if new_stage != deal["stage"]:
        stage_values, became_customer = change_stage(
            conn,
            deal,
            new_stage,
            position=top_position(conn, new_stage, exclude_id=deal_id),
            probability_pct=values.pop("probability_pct", None),
            requested_close_date=values.pop("close_date", None),
            contact_id=contact_id,
        )
        values.update(stage_values)
    conn.execute(
        deals.update().where(deals.c.id == deal_id).values(**values, updated_at=config.now())
    )
    return became_customer


def delete_check(conn: sa.Connection, deal_id: int) -> dict:
    activity_count = conn.execute(
        sa.select(sa.func.count()).where(activities.c.deal_id == deal_id)
    ).scalar_one()
    return {"activity_count": activity_count}


def delete(conn: sa.Connection, deal_id: int) -> None:
    conn.execute(deals.delete().where(deals.c.id == deal_id))
