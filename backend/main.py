"""The FastAPI app."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from backend import config, db
from backend.routes import data, meta, test_support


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
    app.include_router(meta.router)
    app.include_router(data.router)
    if config.test_mode():
        app.include_router(test_support.router)
    return app


app = create_app()
