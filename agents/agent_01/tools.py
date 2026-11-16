"""Banking tools of the agent.

The tools are not defined here: they are declared by the backend MCP server
(backend/app/mcp/server.py), next to the data. This module only connects to it
and converts its tools into LangChain tools.

The backend identifies the customer by the session token of the login page
(demo mode: a sample customer chosen on the page), sent with each tool call.
"""

from collections.abc import Awaitable, Callable
from contextvars import ContextVar

from langchain_core.tools import BaseTool
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain_mcp_adapters.interceptors import MCPToolCallRequest

import config

# Session token of the request being run ("Bearer <token>"), set by main.py for each request.
# A context variable, not the run config: ag-ui-langgraph copies the run config into the
# LangGraph context and the traces, where the token was seen in a warning of the agent logs.
# Each request runs in its own asyncio context, so two customers never share a value.
SESSION_TOKEN: ContextVar[str | None] = ContextVar("session_token", default=None)


async def add_session_token(request: MCPToolCallRequest, handler: Callable[[MCPToolCallRequest], Awaitable]):
    """MCP tool interceptor: add the user's session token to each tool call.

    Reads the token set by main.py (SESSION_TOKEN) and sends it to the backend in the
    Authorization header (request.override(headers=...)), then calls handler.
    The model never sees the token: it is not a tool argument.
    """
    token = SESSION_TOKEN.get()
    if token:
        request = request.override(headers={**(request.headers or {}), "Authorization": token})
    return await handler(request)


async def load_backend_tools() -> list[BaseTool]:
    """Connect to the backend MCP server (streamable HTTP, config.BACKEND_MCP_URL) and return its tools.

    Called once at startup by main.py, without any user: the backend must be running
    and must allow listing the tools without a token (calling a tool requires one).
    The client is created with tool_interceptors=[add_session_token].
    """
    client = MultiServerMCPClient(
        {"backend": {"transport": "streamable_http", "url": config.BACKEND_MCP_URL}},
        tool_interceptors=[add_session_token],
    )
    return await client.get_tools()
