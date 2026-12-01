from fastapi import APIRouter, HTTPException
from fastapi.encoders import jsonable_encoder

from backend import db
from backend.repos import organizations as repo
from backend.schemas import OrganizationIn, OrganizationPatch

router = APIRouter()

NOT_FOUND = "This organization doesn't exist. It may have been deleted."
NAME_TAKEN = [{"field": "name", "message": "An organization with this name already exists."}]


@router.post("/api/organizations", status_code=201)
def create_organization(body: OrganizationIn, engine: db.EngineDep) -> dict:
    with engine.begin() as conn:
        if repo.name_taken(conn, body.name):
            raise HTTPException(422, NAME_TAKEN)
        org_id = repo.create(conn, body.model_dump())
        return repo.detail(conn, org_id)


@router.get("/api/organizations/{org_id}")
def get_organization(org_id: int, engine: db.EngineDep) -> dict:
    with engine.connect() as conn:
        org = repo.detail(conn, org_id)
    if org is None:
        raise HTTPException(404, NOT_FOUND)
    return org


@router.patch("/api/organizations/{org_id}")
def update_organization(org_id: int, body: OrganizationPatch, engine: db.EngineDep) -> dict:
    values = body.model_dump(exclude_unset=True)
    with engine.begin() as conn:
        if not repo.exists(conn, org_id):
            raise HTTPException(404, NOT_FOUND)
        if "name" in values and repo.name_taken(conn, values["name"], exclude_id=org_id):
            raise HTTPException(422, NAME_TAKEN)
        repo.update(conn, org_id, values)
        return repo.detail(conn, org_id)


@router.get("/api/organizations/{org_id}/delete-check")
def organization_delete_check(org_id: int, engine: db.EngineDep) -> dict:
    with engine.connect() as conn:
        if not repo.exists(conn, org_id):
            raise HTTPException(404, NOT_FOUND)
        return repo.delete_check(conn, org_id)


@router.delete("/api/organizations/{org_id}", status_code=204)
def delete_organization(org_id: int, engine: db.EngineDep) -> None:
    """Refused with 409 while the organization still has deals. Its contacts are kept."""
    with engine.begin() as conn:
        org = repo.get(conn, org_id)
        if org is None:
            raise HTTPException(404, NOT_FOUND)
        remaining = repo.deals_with_activity_counts(conn, org_id)
        if remaining:
            count = f"{len(remaining)} deal" if len(remaining) == 1 else f"{len(remaining)} deals"
            message = (
                f"{org['name']} still has {count}. Move each one to another organization or "
                f"delete it, then you can delete {org['name']}."
            )
            raise HTTPException(409, jsonable_encoder({"message": message, "deals": remaining}))
        repo.delete(conn, org_id)
