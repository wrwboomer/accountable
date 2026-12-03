from fastapi import APIRouter, HTTPException

from backend import db, records
from backend.repos import activities as repo
from backend.repos import contacts as contacts_repo
from backend.repos import deals as deals_repo
from backend.schemas import ActivityIn, ActivityPatch

router = APIRouter()

NOT_FOUND = "This activity doesn't exist. It may have been deleted."


@router.post("/api/activities", status_code=201)
def create_activity(body: ActivityIn, engine: db.EngineDep) -> dict:
    """Logged on exactly one record: a contact or a deal."""
    with engine.begin() as conn:
        if body.contact_id is not None and contacts_repo.get(conn, body.contact_id) is None:
            raise HTTPException(422, [{"field": "contact_id", "message": "Choose a contact"}])
        if body.deal_id is not None and deals_repo.get(conn, body.deal_id) is None:
            raise HTTPException(422, [{"field": "deal_id", "message": "Choose a deal"}])
        activity_id = repo.create(conn, body.model_dump())
        return records.found(repo.get(conn, activity_id))


@router.patch("/api/activities/{activity_id}")
def update_activity(activity_id: int, body: ActivityPatch, engine: db.EngineDep) -> dict:
    with engine.begin() as conn:
        if repo.get(conn, activity_id) is None:
            raise HTTPException(404, NOT_FOUND)
        repo.update(conn, activity_id, body.model_dump(exclude_unset=True))
        return records.found(repo.get(conn, activity_id))


@router.delete("/api/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int, engine: db.EngineDep) -> None:
    with engine.begin() as conn:
        if repo.get(conn, activity_id) is None:
            raise HTTPException(404, NOT_FOUND)
        repo.delete(conn, activity_id)
