from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from fastapi.encoders import jsonable_encoder

from backend import db, records
from backend.repos import organizations as repo
from backend.repos import timeline as timeline_repo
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
        return records.found(repo.detail(conn, org_id))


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
        return records.found(repo.detail(conn, org_id))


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


@router.get("/api/organizations")
def list_organizations(
    engine: db.EngineDep,
    q: str | None = None,
    sort: repo.Sort = "name",
    dir: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> dict:
    with engine.connect() as conn:
        return repo.list_page(conn, q, sort, dir == "desc", page, page_size)


@router.get("/api/industries")
def list_industries(engine: db.EngineDep) -> list[str]:
    with engine.connect() as conn:
        return repo.industries(conn)


@router.get("/api/organizations/{org_id}/timeline")
def organization_timeline(
    org_id: int,
    engine: db.EngineDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    cursor: Annotated[int, Query(ge=0)] = 0,
) -> dict:
    with engine.connect() as conn:
        if not repo.exists(conn, org_id):
            raise HTTPException(404, NOT_FOUND)
        return timeline_repo.timeline(conn, "organization", org_id, limit, cursor)
