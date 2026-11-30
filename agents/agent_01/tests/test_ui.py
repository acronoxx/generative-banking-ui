"""Tests of ui.show_interface: no model or backend needed.

The agent runtime is replaced by a simple object with a "state" attribute (the only
thing show_interface reads), holding the page catalog and backend tool results.

page_catalog.json is the real catalog of the page (frontend/src/catalog/), as CopilotKit
sends it: extracted with extractCatalogComponentSchemas of @copilotkit/a2ui-renderer.
To regenerate it after changing the catalog: from frontend/, node scripts/export-catalog.mjs
"""

import json
from pathlib import Path
from types import SimpleNamespace

from langchain_core.messages import ToolMessage

from ui import show_interface

CATALOG = json.loads(Path(__file__).with_name("page_catalog.json").read_text(encoding="utf-8"))

# Results of the fake MCP server (same fields as the backend): accounts, then transactions
ACCOUNTS = [
    {"id": 1, "name": "Compte courant", "account_type": "current", "masked_iban": "FR76 •••0 123", "balance": "1842.35"},
    {"id": 2, "name": "Livret A", "account_type": "savings", "masked_iban": "FR76 •••0 456", "balance": "6200.00"},
]
TRANSACTIONS = [
    {"id": 101, "account_id": 1, "transaction_date": "2026-11-25", "merchant": "Carrefour Market",
     "category": "Courses", "amount": "-54.20"},
]


def runtime_with(messages: list) -> SimpleNamespace:
    return SimpleNamespace(state={"ag-ui": {"a2ui_schema": json.dumps(CATALOG)}, "messages": messages})


def result(data: list, name: str, call_id: str) -> ToolMessage:
    return ToolMessage(content=json.dumps(data), name=name, tool_call_id=call_id)


def bank_runtime() -> SimpleNamespace:
    """tool_result_1 = list_accounts, tool_result_2 = get_recent_transactions."""
    return runtime_with([
        result(ACCOUNTS, "list_accounts", "call_1"),
        result(TRANSACTIONS, "get_recent_transactions", "call_2"),
    ])


def account_card(component_id: str = "root") -> dict:
    return {
        "id": component_id,
        "component": "AccountCard",
        "accountType": {"path": "/tool_result_1/0/account_type"},
        "maskedIban": {"path": "/tool_result_1/0/masked_iban"},
        "balance": {"path": "/tool_result_1/0/balance"},
    }


def transaction_list(path: str) -> dict:
    return {"id": "root", "component": "TransactionList", "transactions": {"path": path}}


def test_valid_interface_returns_envelope():
    """Valid components: the tool returns an A2UI envelope, with the real tool result as data."""
    answer = show_interface([account_card()], bank_runtime())

    assert "Invalid interface" not in answer
    text = json.dumps(json.loads(answer))
    assert "copilotkit://banking" in text  # surface bound to the page catalog
    assert "1842.35" in text  # balance comes from the tool result, not from the model


def test_unknown_component_returns_errors():
    """Component missing from the page catalog: the tool returns errors for the model."""
    unknown = {"id": "root", "component": "LoanSimulator", "amount": 1000}

    answer = show_interface([unknown], bank_runtime())

    assert answer.startswith("Invalid interface")
    assert "LoanSimulator" in answer


def test_missing_root_returns_errors():
    """No component with id "root": the tool returns errors for the model."""
    answer = show_interface([account_card("card_1")], bank_runtime())

    assert answer.startswith("Invalid interface")
    assert "root" in answer


def test_binding_to_missing_result_returns_errors():
    """Path to a tool result that does not exist (no tool was called): errors for the model.

    This is what keeps the figures exact: the model can only point to real results.
    """
    answer = show_interface([account_card()], runtime_with([]))

    assert answer.startswith("Invalid interface")
    assert "tool_result_1" in answer


def test_transactions_bound_to_transactions_are_accepted():
    """TransactionList bound to get_recent_transactions: accepted, extra fields (id...) allowed."""
    answer = show_interface([transaction_list("/tool_result_2")], bank_runtime())

    assert "Invalid interface" not in answer


def test_transactions_bound_to_accounts_returns_errors():
    """TransactionList bound to the list_accounts result (the path exists, the shape is wrong):
    refused, otherwise the page shows « Opération NaN € »."""
    answer = show_interface([transaction_list("/tool_result_1")], bank_runtime())

    assert answer.startswith("Invalid interface")
    assert "root.transactions" in answer
    assert "transaction_date" in answer
