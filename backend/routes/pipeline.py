from fastapi import APIRouter
from fastapi.responses import JSONResponse

from backend import db
from backend.repos import pipeline as repo

router = APIRouter()


@router.get("/api/pipeline")
def get_pipeline(engine: db.EngineDep) -> JSONResponse:
    """The board's cards. Sent as ready-made JSON, since a column can hold thousands of cards."""
    with engine.connect() as conn:
        return JSONResponse(repo.board(conn))
