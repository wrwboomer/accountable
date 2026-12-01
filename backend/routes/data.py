from fastapi import APIRouter

from backend import db

router = APIRouter()


@router.post("/api/data/clear", status_code=204)
def start_fresh(engine: db.EngineDep) -> None:
    """Start fresh: deletes every record. app_meta stays, so a restart doesn't refill the data."""
    with engine.begin() as conn:
        db.clear_records(conn)
