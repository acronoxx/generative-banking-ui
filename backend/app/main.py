"""FastAPI application of the backend: single entry point to the banking data.

Run from the backend folder: uvicorn app.main:app --port 8000

Two parts are mounted, both calling the same services (app/services/):
- /api: HTTP routes used by the page (login, transfer confirmation) and by the tests;
- /mcp: MCP server exposing the agent tools (app/mcp/server.py), streamable HTTP transport.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.mcp.server import mcp


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Start and stop the MCP session manager with the application.

    A FastMCP app mounted in FastAPI does not run its own lifespan: the backend must run
    mcp.session_manager.run() around the application (async with ...: yield).
    """
    async with mcp.session_manager.run():
        yield


def create_app() -> FastAPI:
    """Create the backend application."""

    app = FastAPI(
        title="Generative Banking API",
        description="Backend API for our AI-native banking application",
        version="0.1.0",
        lifespan=lifespan,
    )
    # The page (Vite, port 5173) calls /api directly: login and transfer confirmation
    app.add_middleware(
        CORSMiddleware, allow_origins=["http://localhost:5173"], allow_methods=["*"], allow_headers=["*"]
    )
    app.include_router(auth_router, prefix="/api")

    @app.get("/health")
    def health():
        return {"status": "ok"}

    # MCP server of the agent tools, called by agents/agent_01/tools.py
    app.mount("/mcp", mcp.streamable_http_app())
    return app


app = create_app()
