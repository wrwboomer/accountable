"""The FastAPI app."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend import config, db
from backend.routes import (
    activities,
    contacts,
    dashboard,
    data,
    deals,
    meta,
    organizations,
    pipeline,
    test_support,
)

# What a form shows under a field that's empty but required.
REQUIRED_MESSAGES = {
    "name": "Enter a name",
    "description": "Enter a description",
    "organization_id": "Choose an organization",
    "value_usd": "Enter a value in whole dollars",
    "probability_pct": "Enter a probability from 0 to 100",
    "close_date": "Enter a date",
    "occurred_at": "Enter when it happened",
    "type": "Choose a type",
    "stage": "Choose a stage",
    "status": "Choose a status",
    "follow_up_done": "Choose whether the follow-up is done",
}
RANGE_MESSAGES = {
    "value_usd": "Enter a value from $0 to $1,000,000,000",
    "probability_pct": "Enter a probability from 0 to 100",
}


def field_message(field: str, error: dict) -> str:
    """Turns one Pydantic error into the short message a form shows under the field."""
    kind = error["type"]
    if kind in ("missing", "string_too_short") or error.get("input", "") is None:
        return REQUIRED_MESSAGES.get(field, "Fill in this field")
    if kind == "string_too_long":
        return f"Use {error['ctx']['max_length']:,} characters or fewer"
    if field == "email":
        return "Enter an email address, such as name@example.com"
    if kind in ("greater_than_equal", "less_than_equal"):
        return RANGE_MESSAGES.get(field, "Enter a value in the allowed range")
    if kind.startswith("int_"):
        return "Enter a whole number"
    if kind.startswith("date"):
        return "Enter a date as YYYY-MM-DD"
    if kind.startswith("datetime") or kind == "timezone_aware":
        return "Enter a date and time"
    if kind in ("literal_error", "enum"):
        return "Choose one of the options"
    if kind == "extra_forbidden" and field in ("contact_id", "deal_id"):
        return "An activity stays with the record it was logged on"
    if kind == "extra_forbidden":
        return "This field can't be changed"
    return error["msg"].removeprefix("Value error, ")


async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """Answers 422 with one message per field: {"detail": [{"field", "message"}]}."""
    detail: list[dict] = []
    for error in exc.errors():
        location = [str(part) for part in error["loc"] if part != "body"]
        field = location[0] if location else ""
        if not any(item["field"] == field for item in detail):
            detail.append({"field": field, "message": field_message(field, error)})
    return JSONResponse(status_code=422, content={"detail": detail})


def create_app(db_path: Path | None = None) -> FastAPI:
    """Builds the app. The database is opened, and created if it's new, when the app starts."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        engine = db.make_engine(db_path or config.db_path())
        db.init_db(engine)
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.add_exception_handler(RequestValidationError, validation_error)
    for module in (meta, organizations, contacts, deals, activities, pipeline, dashboard, data):
        app.include_router(module.router)
    if config.test_mode():
        app.include_router(test_support.router)
    return app


app = create_app()
