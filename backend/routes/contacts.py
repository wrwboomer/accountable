from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query

from backend import db, records
from backend.repos import contacts as repo
from backend.repos import organizations as organizations_repo
from backend.repos import timeline as timeline_repo
from backend.schemas import ContactIn, ContactPatch

router = APIRouter()

NOT_FOUND = "This contact doesn't exist. It may have been deleted."
NO_SUCH_ORGANIZATION = [{"field": "organization_id", "message": "Choose an organization"}]


@router.post("/api/contacts", status_code=201)
def create_contact(body: ContactIn, engine: db.EngineDep) -> dict:
    with engine.begin() as conn:
        org_id = body.organization_id
        if org_id is not None and not organizations_repo.exists(conn, org_id):
            raise HTTPException(422, NO_SUCH_ORGANIZATION)
        contact_id = repo.create(conn, body.model_dump())
        return records.found(repo.detail(conn, contact_id))


@router.get("/api/contacts/{contact_id}")
def get_contact(contact_id: int, engine: db.EngineDep) -> dict:
    with engine.connect() as conn:
        contact = repo.detail(conn, contact_id)
    if contact is None:
        raise HTTPException(404, NOT_FOUND)
    return contact


@router.patch("/api/contacts/{contact_id}")
def update_contact(contact_id: int, body: ContactPatch, engine: db.EngineDep) -> dict:
    """Changing organization clears them as main contact on their deals (Decision 5)."""
    values = body.model_dump(exclude_unset=True)
    with engine.begin() as conn:
        if repo.get(conn, contact_id) is None:
            raise HTTPException(404, NOT_FOUND)
        org_id = values.get("organization_id")
        if org_id is not None and not organizations_repo.exists(conn, org_id):
            raise HTTPException(422, NO_SUCH_ORGANIZATION)
        repo.update(conn, contact_id, values)
        return records.found(repo.detail(conn, contact_id))


@router.get("/api/contacts/{contact_id}/delete-check")
def contact_delete_check(contact_id: int, engine: db.EngineDep) -> dict:
    with engine.connect() as conn:
        if repo.get(conn, contact_id) is None:
            raise HTTPException(404, NOT_FOUND)
        return repo.delete_check(conn, contact_id)


@router.delete("/api/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: int, engine: db.EngineDep) -> None:
    """Their deals are kept with no main contact; their activities and status changes go."""
    with engine.begin() as conn:
        if repo.get(conn, contact_id) is None:
            raise HTTPException(404, NOT_FOUND)
        repo.delete(conn, contact_id)


@router.get("/api/contacts")
def list_contacts(
    engine: db.EngineDep,
    q: str | None = None,
    status: Literal["lead", "qualified", "customer"] | None = None,
    organization_id: int | None = None,
    sort: repo.Sort = "name",
    dir: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> dict:
    with engine.connect() as conn:
        return repo.list_page(
            conn, q, status, organization_id, sort, dir == "desc", page, page_size
        )


@router.get("/api/contacts/{contact_id}/timeline")
def contact_timeline(
    contact_id: int,
    engine: db.EngineDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    cursor: Annotated[int, Query(ge=0)] = 0,
) -> dict:
    with engine.connect() as conn:
        if repo.get(conn, contact_id) is None:
            raise HTTPException(404, NOT_FOUND)
        return timeline_repo.timeline(conn, "contact", contact_id, limit, cursor)
