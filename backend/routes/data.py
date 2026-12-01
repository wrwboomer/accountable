from fastapi import APIRouter

from backend import db
from backend.schemas import StartFresh

router = APIRouter()


@router.post("/api/data/clear", status_code=204)
def start_fresh(_body: StartFresh, engine: db.EngineDep) -> None:
    """Start fresh: deletes every record. app_meta stays, so a restart doesn't refill the data.

    It needs the body {"confirm": true}, so another website can't trigger it (see StartFresh).
    """
    with engine.begin() as conn:
        db.clear_records(conn)
