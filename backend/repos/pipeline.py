"""The pipeline board: card moves with position renumbering."""

import sqlalchemy as sa

from backend import config
from backend.repos import deals as deals_repo
from backend.tables import deals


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
    deal = deals_repo.get(conn, deal_id)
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
