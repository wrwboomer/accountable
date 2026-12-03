"""Reads and writes for deals, applying the stage rules."""

from collections.abc import Sequence
from datetime import date
from typing import Literal

import sqlalchemy as sa

from backend import config, db, records, rules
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
    deal_id = records.new_id(
        conn.execute(
            deals.insert().values(
                **values, position=top_position(conn, stage), created_at=now, updated_at=now
            )
        )
    )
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
    requested_close_date: date | None = None,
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
    deal = records.found(get(conn, deal_id))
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


# The "reached a stage" query, shared by the Deals filters (reached and stopped_at) and the
# dashboard funnel so they always agree (Decision 8). Funnel stages run New to Won.
FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]
OPEN_INDEX = {stage: rules.STAGE_ORDER[stage] for stage in rules.OPEN_STAGES}
WON_INDEX = rules.STAGE_ORDER["won"]


def funnel_scope(today: date) -> sa.ColumnElement:
    """Deals open now, or closed in the past 12 months."""
    months = rules.past_12_months(today)
    start, end = months[0][0], months[-1][1]
    return sa.or_(
        deals.c.stage.in_(rules.OPEN_STAGES),
        sa.and_(deals.c.stage.in_(rules.CLOSED_STAGES), deals.c.close_date.between(start, end)),
    )


def reached_index() -> tuple[sa.ColumnElement, sa.FromClause]:
    """How far each deal got, as a stage index, and the history subquery to join for it.

    A Won deal reached every stage. An open deal reached the furthest open stage it's in now or
    has been in. A Lost deal reached the furthest open stage it was in before it was lost.
    """
    visited = sa.union_all(
        sa.select(changes.c.deal_id, changes.c.from_value.label("stage")).where(
            changes.c.kind == "stage"
        ),
        sa.select(changes.c.deal_id, changes.c.to_value.label("stage")).where(
            changes.c.kind == "stage"
        ),
    ).subquery()
    furthest = (
        sa.select(
            visited.c.deal_id,
            sa.func.max(sa.case(OPEN_INDEX, value=visited.c.stage, else_=-1)).label("index"),
        )
        .group_by(visited.c.deal_id)
        .subquery()
    )
    in_history = sa.func.coalesce(furthest.c.index, -1)
    current = sa.case(OPEN_INDEX, value=deals.c.stage, else_=-1)
    index = sa.case(
        (deals.c.stage == "won", WON_INDEX),
        (deals.c.stage == "lost", in_history),
        (current > in_history, current),
        else_=in_history,
    )
    joined = deals.outerjoin(furthest, furthest.c.deal_id == deals.c.id)
    return index, joined


Sort = Literal[
    "name",
    "organization_name",
    "contact_name",
    "stage",
    "value_usd",
    "probability_pct",
    "expected_revenue_usd",
    "close_date",
]


def list_page(
    conn: sa.Connection,
    *,
    q: str | None,
    stages: Sequence[str],
    close_from: date | None,
    close_to: date | None,
    reached: str | None,
    stopped_at: str | None,
    sort: Sort,
    descending: bool,
    page: int,
    page_size: int,
) -> dict:
    """Deals with organization and contact names, expected revenue and the late flag."""
    reached_expr, deals_with_history = reached_index()
    query = sa.select(
        deals.c.id,
        deals.c.name,
        deals.c.organization_id,
        organizations.c.name.label("organization_name"),
        deals.c.contact_id,
        contacts.c.name.label("contact_name"),
        deals.c.stage,
        deals.c.value_usd,
        deals.c.probability_pct,
        deals.c.close_date,
    ).select_from(
        deals_with_history.join(
            organizations, organizations.c.id == deals.c.organization_id
        ).outerjoin(contacts, contacts.c.id == deals.c.contact_id)
    )
    condition = db.search_filter(q, deals.c.name, organizations.c.name, contacts.c.name)
    if condition is not None:
        query = query.where(condition)
    if stages:
        query = query.where(deals.c.stage.in_(stages))
    if close_from is not None:
        query = query.where(deals.c.close_date >= close_from)
    if close_to is not None:
        query = query.where(deals.c.close_date <= close_to)
    if reached is not None:
        query = query.where(
            funnel_scope(config.today()), reached_expr >= rules.STAGE_ORDER[reached]
        )
    if stopped_at is not None:
        query = query.where(
            funnel_scope(config.today()), reached_expr == rules.STAGE_ORDER[stopped_at]
        )

    value_columns: dict[str, sa.ColumnElement] = {
        "stage": sa.case(rules.STAGE_ORDER, value=deals.c.stage),
        "value_usd": deals.c.value_usd,
        "probability_pct": deals.c.probability_pct,
        "expected_revenue_usd": deals.c.value_usd * deals.c.probability_pct,
        "close_date": deals.c.close_date,
    }
    text_columns: dict[str, sa.ColumnElement] = {
        "name": deals.c.name,
        "organization_name": organizations.c.name,
        "contact_name": contacts.c.name,
    }
    if sort in value_columns:
        order = db.value_order(value_columns[sort], descending)
    else:
        order = db.text_order(text_columns[sort], descending)
    result = db.fetch_page(conn, query, [order, deals.c.id], page, page_size)
    today = config.today()
    for item in result["items"]:
        item["expected_revenue_usd"] = rules.expected_revenue(
            item["value_usd"], item["probability_pct"]
        )
        item["is_late"] = rules.is_late(item["stage"], item["close_date"], today)
    return result
