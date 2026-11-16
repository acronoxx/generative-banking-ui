"""A2UI: how the agent describes interfaces for the page.

The agent does not render anything. The page declares its component catalog,
the agent composes an interface with these components and returns it as an A2UI
message (JSON description), sent to the page through AG-UI; the page renders it
with its React components (frontend/src/catalog/).

Exact figures: the model never copies an amount. Every result of a backend tool is
named tool_result_1, tool_result_2... (in the order of the conversation) and the model
points to its values with A2UI bindings, for example {"path": "/tool_result_1/0/balance"}.
show_interface puts the real results in the data model of the surface, so the page
displays what the backend returned, not what the model wrote.
"""

import json
from typing import Any
from uuid import uuid4

from ag_ui_a2ui_toolkit import (
    BASIC_CATALOG_ID,
    create_surface,
    format_validation_errors,
    update_components,
    update_data_model,
    validate_a2ui_components,
    wrap_as_operations_envelope,
)
from langchain.agents.middleware import ModelRequest, dynamic_prompt
from langchain.tools import ToolRuntime
from langchain_core.messages import ToolMessage

from profiles import profile_from_state, profile_rules

INTERFACE_TOOL = "show_interface"
RESULT_PREFIX = "tool_result_"
# Size of each tool result shown to the model in the prompt (the full result is in the history)
PREVIEW_LENGTH = 1500


def page_catalog(state: dict) -> dict | None:
    """Return the A2UI catalog declared by the page, or None if the page sent none.

    The CopilotKit runtime sends it as a context entry; ag-ui-langgraph places it in
    state["ag-ui"]["a2ui_schema"] (JSON string or dict).
    """
    schema = (state.get("ag-ui") or {}).get("a2ui_schema")
    return json.loads(schema) if isinstance(schema, str) else schema


def _parse_text(text: str) -> Any:
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return text


def tool_result_value(message: ToolMessage) -> Any:
    """Return the data of a backend tool result (MCP), as JSON values.

    Checked with the backend MCP server (FastMCP): a tool returning a list gives one text
    block per item plus structured_content {"result": [...]} (kept by langchain-mcp-adapters
    in message.artifact); a tool returning a dict gives a single text block.
    """
    artifact = message.artifact if isinstance(message.artifact, dict) else {}
    structured = artifact.get("structured_content")
    if isinstance(structured, dict):
        return structured["result"] if set(structured) == {"result"} else structured

    content = message.content
    if isinstance(content, str):
        return _parse_text(content)
    texts = [block.get("text", "") for block in content if isinstance(block, dict) and block.get("type") == "text"]
    values = [_parse_text(text) for text in texts]
    return values[0] if len(values) == 1 else values


def tool_results(messages: list) -> dict[str, Any]:
    """Name the results of the backend tools of the conversation: {"tool_result_1": data, ...}.

    The results of show_interface itself are skipped. Numbering follows the order of the
    conversation, so a name never changes once given.
    """
    results: dict[str, Any] = {}
    for message in messages:
        if isinstance(message, ToolMessage) and message.name != INTERFACE_TOOL:
            results[f"{RESULT_PREFIX}{len(results) + 1}"] = tool_result_value(message)
    return results


@dynamic_prompt
def catalog_prompt(request: ModelRequest) -> str:
    """Build the system prompt of each model call: prompt.md with the rules of the interface
    profile chosen on the page, + the page components + the named tool results.

    Needed because CopilotKitMiddleware does not copy state["ag-ui"] into the prompt.
    """
    rules = profile_rules(profile_from_state(request.state))
    parts = [(request.system_prompt or "").replace("{profile_rules}", rules)]

    catalog = page_catalog(request.state)
    if catalog:
        parts.append(f"## Available components (JSON schema)\n{json.dumps(catalog['components'], ensure_ascii=False)}")

    messages = request.state.get("messages", [])
    results = tool_results(messages)
    if results:
        names = [message.name for message in messages if isinstance(message, ToolMessage) and message.name != INTERFACE_TOOL]
        lines = [
            f"- {ref} ({tool}): {json.dumps(value, ensure_ascii=False, default=str)[:PREVIEW_LENGTH]}"
            for (ref, value), tool in zip(results.items(), names)
        ]
        parts.append(
            "## Data available for the interface\n"
            'Bind values with {"path": "/<name>/..."} (JSON Pointer), never copy them.\n' + "\n".join(lines)
        )

    return "\n\n".join(parts)


def show_interface(components: list[dict[str, Any]], runtime: ToolRuntime) -> str:
    """Display an interface to the customer, composed with the available components.

    Args:
        components: A2UI v0.9 components, as a flat list. One component has the id "root";
            containers (Column, Row, Card) list the ids of their children. Amounts, dates and
            other figures must be bound to the tool results with {"path": "/tool_result_N/..."},
            never written by hand.

    Returns the A2UI message for the page or, if the interface is invalid (unknown component,
    missing property, path that does not exist), the errors so that the model can fix them
    and call the tool again.
    """
    catalog = page_catalog(runtime.state)
    data = tool_results(runtime.state.get("messages", []))

    check = validate_a2ui_components(components=components, data=data, catalog=catalog)
    if not check["valid"]:
        # Sent back to the model, which fixes the components and calls the tool again
        return "Invalid interface, fix it and try again:\n" + format_validation_errors(check["errors"])

    surface = f"surface-{uuid4().hex[:8]}"
    operations = [
        create_surface(surface, (catalog or {}).get("catalogId", BASIC_CATALOG_ID)),
        update_components(surface, components),
    ]
    if data:
        operations.append(update_data_model(surface, json.loads(json.dumps(data, default=str))))
    return wrap_as_operations_envelope(operations)
