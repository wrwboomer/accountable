from fastapi import APIRouter

from backend import db
from backend.repos import dashboard as repo

router = APIRouter()


@router.get("/api/dashboard")
def get_dashboard(engine: db.EngineDep) -> dict:
    with engine.connect() as conn:
        return repo.dashboard(conn)
