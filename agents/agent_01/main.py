"""AG-UI server of the banking assistant, called by the CopilotKit runtime.

Run from this folder: python main.py (the backend MCP server must already be running).
"""

import asyncio
import hashlib
import httpx
from fastapi import HTTPException

import uvicorn
from ag_ui.core.types import RunAgentInput
from ag_ui.encoder import EventEncoder
from ag_ui_langgraph import LangGraphAgent
from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

import config
from agent import build_agent, generate_title
from tools import SESSION_TOKEN, load_backend_tools


class TitleRequest(BaseModel):
    """Body of POST /title: the first message of a conversation."""

    message: str


def read_session_token(request: Request) -> str | None:
    """Return the Authorization header of the request ("Bearer <token>"), or None.

    The page sends it to the CopilotKit runtime, which forwards it to the agent by default.
    """
    return request.headers.get("authorization")


def create_app() -> FastAPI:
    """Create the AG-UI server.

    1. load the banking tools from the backend (tools.load_backend_tools), once;
    2. build the agent with them (agent.build_agent) and wrap it in a LangGraphAgent,
       which translates its steps into AG-UI events;
    3. declare our own AG-UI endpoint POST "/" (add_langgraph_fastapi_endpoint is not
       used: it drops the request headers, so the session token would be lost).

    At each request, the endpoint reads the session token (read_session_token) and sets it
    for the tools (tools.SESSION_TOKEN, never in the run config). Then it clones the
    LangGraphAgent, runs it and streams its steps (text, tool calls) as AG-UI events (EventEncoder).
    """
    tools = asyncio.run(load_backend_tools())
    # emit_raw_events=False: the raw LangGraph events are not needed by the page
    agent = LangGraphAgent(name="agent_01", graph=build_agent(tools), emit_raw_events=False)
    app = FastAPI()

    @app.post("/")
    async def run_agent(input_data: RunAgentInput, request: Request):

        # Clone per request
        run = agent.clone()
        token = read_session_token(request)
        if not token:
            raise HTTPException(status_code=401, detail="Authentication required")
        async with httpx.AsyncClient(timeout=10) as client:
            me = await client.get(config.BACKEND_MCP_URL.split("/mcp")[0] + "/auth/me", headers={"Authorization": token})
        if me.status_code != 200 or me.json().get("role") != "customer":
            raise HTTPException(status_code=403, detail="Customer access required")
        # Scope the server-side checkpoint to the authenticated session.
        input_data = input_data.model_copy(update={"thread_id": hashlib.sha256((token + ":" + input_data.thread_id).encode()).hexdigest()})
        encoder = EventEncoder(
            accept=request.headers.get("accept")
        )

        async def events():
            context_token = SESSION_TOKEN.set(token)

            try:
                async for event in run.run(input_data):
                    yield encoder.encode(event)

            finally:
                SESSION_TOKEN.reset(context_token)

        return StreamingResponse(
            events(),
            media_type=encoder.get_content_type()
        )

    @app.post("/title")
    async def conversation_title(body: TitleRequest) -> dict[str, str]:
        # Short title of a conversation for the sidebar, from its first message
        # (relayed by the CopilotKit runtime: the page only talks to the runtime)
        return {"title": await generate_title(body.message)}

    return app


if __name__ == "__main__":
    uvicorn.run(create_app(), host="0.0.0.0", port=config.AGENT_PORT)
