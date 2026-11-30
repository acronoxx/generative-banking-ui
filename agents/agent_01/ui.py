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
import logging
from typing import Any
from uuid import uuid4

from jsonschema import Draft202012Validator
from jsonschema.exceptions import best_match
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

# uvicorn's logger: its messages appear in the terminal of the agent (main.py is run by uvicorn)
logger = logging.getLogger("uvicorn.error")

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
    """Read a text block as JSON when it is JSON, otherwise keep the text."""
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return text


def tool_result_value(message: ToolMessage) -> Any:
    """Return the data of a backend tool result (MCP), as JSON values.

    With FastMCP, a tool returning a list gives one text block per item plus
    structured_content {"result": [...]} (kept by langchain-mcp-adapters in message.artifact);
    a tool returning a dict gives a single text block.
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


def _resolve_pointer(data: Any, path: str) -> Any:
    """Return the value at a JSON Pointer ("/tool_result_1/0/balance") in data. Raises if absent."""
    value = data
    for segment in path.split("/")[1:]:
        segment = segment.replace("~1", "/").replace("~0", "~")
        value = value[int(segment)] if isinstance(value, list) else value[segment]
    return value


def _property_schemas(component_schema: dict) -> dict[str, dict]:
    """Return {property: JSON schema} of a component of the catalog.

    The page sends each component as {"allOf": [{"$ref": ...common...}, {"properties": {...}}]}.
    """
    properties = dict(component_schema.get("properties", {}))
    for part in component_schema.get("allOf", []):
        properties.update(part.get("properties", {}))
    return properties


def _is_binding(schema: dict) -> bool:
    """True for the alternatives of a property that are not a plain value: {"path"}, {"call"}, $ref."""
    return "$ref" in schema or bool({"path", "call"} & set(schema.get("properties", {})))


def _allow_extra_fields(schema: Any) -> Any:
    """Copy of a schema without "additionalProperties": false.

    The backend returns more fields than a component uses (id, account_id...): they are allowed.
    """
    if isinstance(schema, dict):
        return {k: _allow_extra_fields(v) for k, v in schema.items() if not (k == "additionalProperties" and v is False)}
    if isinstance(schema, list):
        return [_allow_extra_fields(item) for item in schema]
    return schema


def check_bound_data(components: list[dict[str, Any]], data: dict[str, Any], catalog: dict | None) -> list[str]:
    """Check that the data each property points to has the shape expected by the component.

    The toolkit validator only checks that a path exists: a TransactionList bound to the
    list_accounts result passed, and the page showed « Opération NaN € ». Here the value found
    at the path is checked against the property schema of the catalog (required fields, types).
    Returns one message per problem, for the model.
    """
    if not catalog:
        return []
    errors: list[str] = []
    for component in components:
        schema = (catalog.get("components") or {}).get(component.get("component"))
        if not isinstance(schema, dict):
            continue  # unknown component: already reported by the toolkit validator
        for name, prop_schema in _property_schemas(schema).items():
            value = component.get(name)
            # Only plain bindings {"path": "/..."} (the templates of lists have other keys)
            if not (isinstance(value, dict) and set(value) == {"path"} and str(value["path"]).startswith("/")):
                continue
            try:
                bound = _resolve_pointer(data, value["path"])
            except (KeyError, IndexError, ValueError, TypeError):
                continue  # path that does not exist: already reported by the toolkit validator
            plain = [alt for alt in prop_schema.get("anyOf", [prop_schema]) if not _is_binding(alt)]
            if not plain:
                continue
            # One possible shape: checked directly, so that the message gives the precise reason
            # (e.g. "'transaction_date' is a required property")
            expected = _allow_extra_fields(plain[0] if len(plain) == 1 else {"anyOf": plain})
            error = best_match(Draft202012Validator(expected).iter_errors(bound))
            if error is not None:
                errors.append(
                    f"{component.get('id')}.{name}: the data at {value['path']} does not fit "
                    f"({error.message}). Bind this property to the result of the right tool."
                )
    return errors


@dynamic_prompt
def catalog_prompt(request: ModelRequest) -> str:
    """Build the system prompt of each model call: prompt.md + the page components
    + the named tool results.

    Needed because CopilotKitMiddleware does not copy state["ag-ui"] into the prompt.
    """
    parts = [request.system_prompt or ""]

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
    logger.info("show_interface: %s", json.dumps(components, ensure_ascii=False))

    # Errors are sent back to the model, which fixes the components and calls the tool again
    check = validate_a2ui_components(components=components, data=data, catalog=catalog)
    if not check["valid"]:
        logger.info("show_interface refused: %s", check["errors"])
        return "Invalid interface, fix it and try again:\n" + format_validation_errors(check["errors"])
    shape_errors = check_bound_data(components, data, catalog)
    if shape_errors:
        logger.info("show_interface refused: %s", shape_errors)
        return "Invalid interface, fix it and try again:\n" + "\n".join(f"- {error}" for error in shape_errors)

    surface = f"surface-{uuid4().hex[:8]}"
    operations = [
        create_surface(surface, (catalog or {}).get("catalogId", BASIC_CATALOG_ID)),
        update_components(surface, components),
    ]
    if data:
        # default=str: values JSON cannot write (Decimal, dates) are sent as text
        operations.append(update_data_model(surface, json.loads(json.dumps(data, default=str))))
    return wrap_as_operations_envelope(operations)
