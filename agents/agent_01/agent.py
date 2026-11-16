"""Banking assistant: model, system prompt, middlewares and agent loop.

The loop itself (model -> tools -> model) is provided by LangChain's create_agent:
this module only configures it.
"""

from datetime import date
from pathlib import Path

from copilotkit import CopilotKitMiddleware
from langchain.agents import create_agent
from langchain_core.tools import BaseTool
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph.state import CompiledStateGraph

import config
import ui

PROMPT_FILE = Path(__file__).with_name("prompt.md")


def build_model() -> ChatOpenAI:
    """Create the chat model, reached through the IMT gateway (OpenAI-compatible).

    The gateway expects the key both as API key and as "subscription-key" query parameter.
    Reasoning effort "none", as the entry luna_none of the LLM benchmark (99/100 in its
    report v6): with a reasoning effort, the benchmark found that function calling may be refused.
    """
    return ChatOpenAI(
        model=config.OPENAI_MODEL,
        base_url=config.OPENAI_BASE_URL,
        api_key=config.OPENAI_API_KEY,
        default_query={"subscription-key": config.OPENAI_API_KEY},
        reasoning_effort="none",
    )


def load_prompt() -> str:
    """Read the system prompt from prompt.md, with today's date in place of {today}.

    The page component catalog and the tool results are added at each model call
    by ui.catalog_prompt.
    """
    return PROMPT_FILE.read_text(encoding="utf-8").replace("{today}", date.today().isoformat())


def build_agent(tools: list[BaseTool]) -> CompiledStateGraph:
    """Assemble the agent and return it, ready to be exposed by main.py.

    Args:
        tools: banking tools discovered on the backend MCP server (tools.load_backend_tools).

    The agent receives these tools plus ui.show_interface, the middlewares
    CopilotKitMiddleware then ui.catalog_prompt, and a checkpointer that keeps
    the history of each conversation (InMemorySaver: lost when the agent restarts).
    """
    return create_agent(
        model=build_model(),
        system_prompt=load_prompt(),
        tools=[*tools, ui.show_interface],
        middleware=[CopilotKitMiddleware(), ui.catalog_prompt],
        checkpointer=InMemorySaver(),
    )
