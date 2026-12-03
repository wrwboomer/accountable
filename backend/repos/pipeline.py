"""The pipeline board: its cards, and card moves with position renumbering."""

from datetime import timedelta

import sqlalchemy as sa

from backend import config, records, rules
from backend.repos import deals as deals_repo
from backend.tables import contacts, deals, organizations


class MoveError(ValueError):
    """The card the deal was dropped above isn't in the target column."""


def drop_position(conn: sa.Connection, deal_id: int, stage: str, before_deal_id: int | None) -> int:
    """The position for a card dropped above another card, or at the bottom of the column.

    Cards at or below the drop point shift down one, so the column keeps its order.
    """
    if before_deal_id is None:
        highest = conn.execute(
            sa.select(sa.func.max(deals.c.position)).where(
                deals.c.stage == stage, deals.c.id != deal_id
            )
        ).scalar_one()
        return 0 if highest is None else highest + 1
    before = deals_repo.get(conn, before_deal_id)
    if before is None or before["stage"] != stage or before_deal_id == deal_id:
        raise MoveError("Drop the card above a card in the same column")
    conn.execute(
        deals.update()
        .where(
            deals.c.stage == stage,
            deals.c.position >= before["position"],
            deals.c.id != deal_id,
        )
        .values(position=deals.c.position + 1)
    )
    return before["position"]


def move(conn: sa.Connection, deal_id: int, stage: str, before_deal_id: int | None) -> dict | None:
    """A board move: the card goes where it was dropped, with the automatic stage values.

    Returns any contact who became a customer.
    """
    deal = records.found(deals_repo.get(conn, deal_id))
    position = drop_position(conn, deal_id, stage, before_deal_id)
    values: dict = {"position": position}
    became_customer = None
    if stage != deal["stage"]:
        values, became_customer = deals_repo.change_stage(
            conn, deal, stage, position=position, contact_id=deal["contact_id"]
        )
    conn.execute(
        deals.update().where(deals.c.id == deal_id).values(**values, updated_at=config.now())
    )
    return became_customer


def board(conn: sa.Connection) -> dict:
    """Open deals, plus Won and Lost deals closed in the past 90 days, as cards grouped by stage
    in position order. Only the fields a card shows, with dates already as text (PF-4)."""
    today = config.today()
    since = today - timedelta(days=rules.PIPELINE_CLOSED_DAYS)
    rows = conn.execute(
        sa.select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.value_usd,
            deals.c.probability_pct,
            deals.c.close_date,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .select_from(
            deals.join(organizations, organizations.c.id == deals.c.organization_id).outerjoin(
                contacts, contacts.c.id == deals.c.contact_id
            )
        )
        .where(
            sa.or_(
                deals.c.stage.in_(rules.OPEN_STAGES),
                sa.and_(deals.c.stage.in_(rules.CLOSED_STAGES), deals.c.close_date >= since),
            )
        )
        .order_by(deals.c.position, deals.c.id)
    )
    columns: dict[str, list[dict]] = {stage: [] for stage in rules.STAGE_IDS}
    for row in rows:
        columns[row.stage].append(
            {
                "id": row.id,
                "name": row.name,
                "stage": row.stage,
                "value_usd": row.value_usd,
                "probability_pct": row.probability_pct,
                "close_date": row.close_date.isoformat(),
                "organization_name": row.organization_name,
                "contact_name": row.contact_name,
                "is_late": rules.is_late(row.stage, row.close_date, today),
            }
        )
    return {"columns": [{"stage": stage, "cards": columns[stage]} for stage in rules.STAGE_IDS]}
