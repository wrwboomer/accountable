"""The FastAPI app."""

from fastapi import FastAPI

from backend.routes import meta


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable")
    app.include_router(meta.router)
    return app


app = create_app()
