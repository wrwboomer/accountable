from datetime import date
from typing import Annotated, Literal

import sqlalchemy as sa
from fastapi import APIRouter, HTTPException, Query

from backend import db, records
from backend.repos import contacts as contacts_repo
from backend.repos import deals as repo
from backend.repos import organizations as organizations_repo
from backend.repos import pipeline as pipeline_repo
from backend.repos import timeline as timeline_repo
from backend.schemas import DealIn, DealMove, DealPatch

router = APIRouter()

NOT_FOUND = "This deal doesn't exist. It may have been deleted."


def check_links(conn: sa.Connection, org_id: int, contact_id: int | None) -> None:
    """The organization must exist, and a main contact must work there (spec BR-4)."""
    if not organizations_repo.exists(conn, org_id):
        raise HTTPException(
            422, [{"field": "organization_id", "message": "Choose an organization"}]
        )
    if contact_id is not None and not contacts_repo.works_at(conn, contact_id, org_id):
        raise HTTPException(
            422,
            [{"field": "contact_id", "message": "Choose a contact at this deal's organization"}],
        )


def with_new_customer(conn: sa.Connection, deal_id: int, became_customer: dict | None) -> dict:
    return {**records.found(repo.detail(conn, deal_id)), "became_customer": became_customer}


@router.post("/api/deals", status_code=201)
def create_deal(body: DealIn, engine: db.EngineDep) -> dict:
    with engine.begin() as conn:
        check_links(conn, body.organization_id, body.contact_id)
        deal_id, became_customer = repo.create(conn, body.model_dump())
        return with_new_customer(conn, deal_id, became_customer)


@router.get("/api/deals/{deal_id}")
def get_deal(deal_id: int, engine: db.EngineDep) -> dict:
    with engine.connect() as conn:
        deal = repo.detail(conn, deal_id)
    if deal is None:
        raise HTTPException(404, NOT_FOUND)
    return deal


@router.patch("/api/deals/{deal_id}")
def update_deal(deal_id: int, body: DealPatch, engine: db.EngineDep) -> dict:
    """Applies the stage rules. Changing organization clears the main contact unless the same
    change names a contact at the new organization."""
    values = body.model_dump(exclude_unset=True)
    with engine.begin() as conn:
        deal = repo.get(conn, deal_id)
        if deal is None:
            raise HTTPException(404, NOT_FOUND)
        org_id = values.get("organization_id", deal["organization_id"])
        if org_id != deal["organization_id"] and "contact_id" not in values:
            values["contact_id"] = None
        check_links(conn, org_id, values.get("contact_id", deal["contact_id"]))
        became_customer = repo.update(conn, deal_id, values)
        return with_new_customer(conn, deal_id, became_customer)


@router.post("/api/deals/{deal_id}/move")
def move_deal(deal_id: int, body: DealMove, engine: db.EngineDep) -> dict:
    """A board move: {stage, before_deal_id}, where before_deal_id is the card it was dropped
    above, or null for the bottom of the column."""
    with engine.begin() as conn:
        if repo.get(conn, deal_id) is None:
            raise HTTPException(404, NOT_FOUND)
        try:
            became_customer = pipeline_repo.move(conn, deal_id, body.stage, body.before_deal_id)
        except pipeline_repo.MoveError as error:
            raise HTTPException(422, [{"field": "before_deal_id", "message": str(error)}]) from None
        return with_new_customer(conn, deal_id, became_customer)


@router.get("/api/deals/{deal_id}/delete-check")
def deal_delete_check(deal_id: int, engine: db.EngineDep) -> dict:
    with engine.connect() as conn:
        if repo.get(conn, deal_id) is None:
            raise HTTPException(404, NOT_FOUND)
        return repo.delete_check(conn, deal_id)


@router.delete("/api/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: int, engine: db.EngineDep) -> None:
    """Its activities and stage changes go with it."""
    with engine.begin() as conn:
        if repo.get(conn, deal_id) is None:
            raise HTTPException(404, NOT_FOUND)
        repo.delete(conn, deal_id)


Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]


@router.get("/api/deals")
def list_deals(
    engine: db.EngineDep,
    q: str | None = None,
    stage: Annotated[list[Stage], Query()] = [],  # noqa: B006 - FastAPI copies the default
    close_from: date | None = None,
    close_to: date | None = None,
    reached: Literal["new", "qualified", "proposal", "negotiation", "won"] | None = None,
    stopped_at: Literal["new", "qualified", "proposal", "negotiation"] | None = None,
    sort: repo.Sort = "name",
    dir: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> dict:
    """Filters: stage (repeatable), close date range (both ends included), reached, and
    stopped_at (reached that stage and went no further). The last two are counted as in the sales
    funnel, among deals open now or closed in the past 12 months."""
    with engine.connect() as conn:
        return repo.list_page(
            conn,
            q=q,
            stages=stage,
            close_from=close_from,
            close_to=close_to,
            reached=reached,
            stopped_at=stopped_at,
            sort=sort,
            descending=dir == "desc",
            page=page,
            page_size=page_size,
        )


@router.get("/api/deals/{deal_id}/timeline")
def deal_timeline(
    deal_id: int,
    engine: db.EngineDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    cursor: Annotated[int, Query(ge=0)] = 0,
) -> dict:
    with engine.connect() as conn:
        if repo.get(conn, deal_id) is None:
            raise HTTPException(404, NOT_FOUND)
        return timeline_repo.timeline(conn, "deal", deal_id, limit, cursor)
