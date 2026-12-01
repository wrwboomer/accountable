"""POST /api/test/reset, mounted only when ACCOUNTABLE_TEST_MODE=1."""

from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from backend import db, large_data, sample_data

router = APIRouter()


class ResetRequest(BaseModel):
    dataset: Literal["sample", "empty", "large"] = "sample"


@router.post("/api/test/reset", status_code=204)
def reset(request: ResetRequest, engine: db.EngineDep) -> None:
    with engine.begin() as conn:
        db.clear_records(conn)
        if request.dataset == "sample":
            sample_data.load(conn)
        elif request.dataset == "large":
            large_data.load(conn)
