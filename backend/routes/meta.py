from fastapi import APIRouter

from backend import config, rules

router = APIRouter()


@router.get("/api/meta")
def get_meta() -> dict:
    return {
        "today": config.today().isoformat(),
        "stages": rules.STAGES,
        "statuses": rules.STATUSES,
        "activity_types": rules.ACTIVITY_TYPES,
    }
