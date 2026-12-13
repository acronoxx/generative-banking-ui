"""Tests des outils MCP utilisés par l'agent IA (app/mcp/server.py et actions.py).

Ce que l'on vérifie (risques R4 et R5 de l'AMDEC) :
* sans jeton valide de client, aucun outil ne renvoie de données ;
* l'agent ne peut PAS exécuter un virement : il le prépare, le client confirme ;
* les résultats envoyés au modèle ne contiennent ni jeton, ni IBAN complet,
  ni numéro de carte.

Les outils sont appelés directement, avec un faux « contexte MCP » qui porte
l'en-tête Authorization, comme le ferait l'agent. Base PostgreSQL de test.
"""

import asyncio
import json
from decimal import Decimal
from types import SimpleNamespace

import pytest
from mcp.server.fastmcp.exceptions import ToolError
from sqlalchemy import func, select

from backend.app.mcp import server
from backend.models.transactions import BankTransaction
from backend.models.transfer_requests import TransferRequest
from backend.tests.conftest import DEFAULT_PIN, login_email


def context(authorization=None):
    """Faux contexte MCP : seule la requête HTTP et ses en-têtes sont lus."""
    headers = {} if authorization is None else {"Authorization": authorization}
    return SimpleNamespace(request_context=SimpleNamespace(request=SimpleNamespace(headers=headers)))


@pytest.fixture
def agent(client, factory):
    """Un client avec deux comptes et une carte, et le contexte MCP de son agent."""
    user, customer = factory.customer_user()
    checking = factory.account(customer)
    savings = factory.account(customer, account_type="savings")
    card = factory.card(checking)
    token = client.post(
        "/auth/login", json={"email": login_email(user), "pin": DEFAULT_PIN}
    ).json()["access_token"]
    return SimpleNamespace(
        user=user,
        customer=customer,
        checking=checking,
        savings=savings,
        card=card,
        token=token,
        ctx=context(f"Bearer {token}"),
    )


def count_rows(db, model):
    db.expire_all()
    return db.scalar(select(func.count()).select_from(model))


# ---------------- Liste des outils ----------------

def tool_names():
    return {tool.name for tool in asyncio.run(server.mcp.list_tools())}


def test_tools_listed_without_token():
    """L'agent liste les outils au démarrage, avant toute connexion."""
    assert {"list_accounts", "prepare_transfer", "list_cards"} <= tool_names()


def test_no_tool_can_execute_a_transfer_or_a_subscription():
    """Seuls des outils « prepare_* » existent : l'exécution reste côté client."""
    names = tool_names()
    forbidden = {"transfer", "execute_transfer", "create_transfer", "subscribe", "create_subscription"}
    assert names.isdisjoint(forbidden)
    assert not any(name.startswith(("execute", "confirm", "delete", "cancel")) for name in names)


def test_ping_needs_no_authentication():
    assert server.ping() is not None


# ---------------- Authentification des appels d'outils ----------------

@pytest.mark.parametrize(
    "authorization",
    [None, "", "Bearer ", "Bearer faux-jeton", "Basic dXNlcjpwYXNz", "jeton-sans-schema"],
)
def test_tool_call_without_valid_token_is_refused(agent, authorization):
    with pytest.raises(ToolError):
        server.list_accounts(context(authorization))


def test_tool_call_without_http_request_is_refused(agent):
    ctx = SimpleNamespace(request_context=SimpleNamespace(request=None))

    with pytest.raises(ToolError, match="Authentication required"):
        server.list_accounts(ctx)


def test_tool_call_with_revoked_token_is_refused(client, agent):
    client.post("/auth/logout", headers={"Authorization": f"Bearer {agent.token}"})

    with pytest.raises(ToolError):
        server.list_accounts(agent.ctx)


@pytest.mark.parametrize("role", ["advisor", "admin"])
def test_tools_are_reserved_to_customers(client, factory, login, role):
    user = factory.advisor_user()[0] if role == "advisor" else factory.admin_user()
    headers = login(user)

    with pytest.raises(ToolError, match="Customer access required"):
        server.list_accounts(context(headers["Authorization"]))


def test_tools_only_return_the_connected_customer_data(agent, factory):
    _, other = factory.customer_user()
    factory.account(other)

    accounts = server.list_accounts(agent.ctx)

    assert {account["id"] for account in accounts} == {agent.checking.id, agent.savings.id}


# ---------------- Préparation de virement : aucun argent ne bouge ----------------

def test_prepare_transfer_moves_no_money(agent, db):
    preview = server.prepare_transfer(
        agent.ctx,
        source_account_id=agent.checking.id,
        destination_account_id=agent.savings.id,
        amount=Decimal("100.00"),
    )

    assert preview["status"] == "pending_confirmation"
    assert preview["requires_confirmation"] is True
    assert preview["estimated_remaining_balance"] == "900.00"
    db.refresh(agent.checking)
    db.refresh(agent.savings)
    assert agent.checking.balance == agent.savings.balance == Decimal("1000.00")
    assert count_rows(db, BankTransaction) == 0
    assert count_rows(db, TransferRequest) == 0


def test_each_preview_gets_a_fresh_idempotency_key(agent):
    args = dict(
        source_account_id=agent.checking.id,
        destination_account_id=agent.savings.id,
        amount=Decimal("10.00"),
    )

    first = server.prepare_transfer(agent.ctx, **args)
    second = server.prepare_transfer(agent.ctx, **args)

    assert first["idempotency_key"] != second["idempotency_key"]


def test_prepared_transfer_is_executed_only_when_the_customer_confirms(client, agent, db):
    """Parcours complet : l'agent prépare, puis le client confirme via l'API."""
    preview = server.prepare_transfer(
        agent.ctx,
        source_account_id=agent.checking.id,
        destination_account_id=agent.savings.id,
        amount=Decimal("100.00"),
    )

    response = client.post(
        "/transfers",
        json={
            "source_account_id": preview["source_account_id"],
            "destination_account_id": preview["destination_account_id"],
            "amount": preview["amount"],
        },
        headers={"Authorization": f"Bearer {agent.token}", "Idempotency-Key": preview["idempotency_key"]},
    )

    assert response.status_code == 201
    db.refresh(agent.checking)
    assert agent.checking.balance == Decimal("900.00")


def test_agent_cannot_prepare_a_transfer_from_another_customer(agent, factory):
    _, other = factory.customer_user()
    victim = factory.account(other)

    with pytest.raises(ToolError):
        server.prepare_transfer(
            agent.ctx,
            source_account_id=victim.id,
            destination_account_id=agent.checking.id,
            amount=Decimal("10.00"),
        )


@pytest.mark.parametrize(
    "amount, expected",
    [
        (Decimal("0"), "Invalid transfer parameters"),
        (Decimal("-50"), "Invalid transfer parameters"),
        (Decimal("10.001"), "Invalid transfer parameters"),
        (Decimal("5000.00"), "Insufficient balance"),
    ],
)
def test_agent_cannot_prepare_an_invalid_transfer(agent, amount, expected):
    with pytest.raises(ToolError, match=expected):
        server.prepare_transfer(
            agent.ctx,
            source_account_id=agent.checking.id,
            destination_account_id=agent.savings.id,
            amount=amount,
        )


def test_agent_cannot_prepare_a_transfer_to_the_same_account(agent):
    with pytest.raises(ToolError):
        server.prepare_transfer(
            agent.ctx,
            source_account_id=agent.checking.id,
            destination_account_id=agent.checking.id,
            amount=Decimal("10.00"),
        )


def test_prepare_subscription_creates_nothing(agent, factory, db):
    from backend.models.subscriptions import Subscription

    product = factory.product()

    preview = server.prepare_subscription(agent.ctx, product_id=product.id)

    assert preview["requires_confirmation"] is True
    assert count_rows(db, Subscription) == 0


# ---------------- Rien de sensible n'est envoyé au modèle ----------------

def all_tool_results(agent):
    return [
        server.list_accounts(agent.ctx),
        server.list_cards(agent.ctx),
        server.prepare_transfer(
            agent.ctx,
            source_account_id=agent.checking.id,
            destination_account_id=agent.savings.id,
            amount=Decimal("10.00"),
        ),
    ]


def test_tool_result_never_contains_token(agent):
    """Le jeton n'apparaît dans aucun résultat (envoyé au modèle, à la page, aux traces)."""
    text = json.dumps(all_tool_results(agent), default=str)

    assert agent.token not in text


def test_tool_results_never_contain_full_iban_or_card_number(agent):
    text = json.dumps(all_tool_results(agent), default=str)

    for secret in (agent.checking.iban, agent.savings.iban, agent.card.card_number_test, agent.card.card_token):
        assert secret not in text


def test_tool_results_never_contain_the_pin_hash(agent):
    text = json.dumps(all_tool_results(agent), default=str)

    assert agent.user.app_pin_hash not in text
