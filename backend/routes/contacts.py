from fastapi import APIRouter, HTTPException

from backend import db
from backend.repos import contacts as repo
from backend.repos import organizations as organizations_repo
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
        return repo.detail(conn, contact_id)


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
        return repo.detail(conn, contact_id)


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
