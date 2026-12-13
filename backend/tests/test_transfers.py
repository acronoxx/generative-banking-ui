"""Tests des virements (POST /transfers, app/services/transfers.py).

Règle d'or vérifiée partout : quand un virement est refusé, AUCUN argent ne bouge.
Tests d'intégration : vraie API, base PostgreSQL de test.
"""

from decimal import Decimal
from itertools import count

import pytest
from sqlalchemy import func, select

from backend.models.audit_log import AuditLog
from backend.models.transactions import BankTransaction
from backend.models.transfer_requests import TransferRequest

_keys = count(1)


@pytest.fixture
def setup(factory, login):
    """Alice (2 comptes à 1000 €) et Bob (1 compte à 1000 €)."""
    alice, alice_customer = factory.customer_user()
    bob, bob_customer = factory.customer_user()
    return dict(
        alice=alice,
        headers=login(alice),
        checking=factory.account(alice_customer),
        savings=factory.account(alice_customer, account_type="savings"),
        bob=bob,
        bob_account=factory.account(bob_customer),
    )


def transfer(client, headers, source, destination, amount="100.00", key=None, **extra):
    body = {
        "source_account_id": source.id,
        "destination_account_id": destination.id,
        "amount": amount,
        **extra,
    }
    key = key or f"key-{next(_keys)}"
    return client.post("/transfers", json=body, headers={**headers, "Idempotency-Key": key})


def balance(db, account):
    db.refresh(account)
    return account.balance


def count_rows(db, model):
    db.expire_all()
    return db.scalar(select(func.count()).select_from(model))


def assert_nothing_moved(db, *accounts):
    for account in accounts:
        assert balance(db, account) == Decimal("1000.00")
    assert count_rows(db, BankTransaction) == 0
    assert count_rows(db, TransferRequest) == 0


# ---------------- Virement réussi ----------------

def test_valid_transfer_moves_the_money(client, setup, db):
    response = transfer(client, setup["headers"], setup["checking"], setup["savings"], "250.50")

    assert response.status_code == 201, response.text
    assert balance(db, setup["checking"]) == Decimal("749.50")
    assert balance(db, setup["savings"]) == Decimal("1250.50")


def test_transfer_to_another_customer_is_allowed(client, setup, db):
    response = transfer(client, setup["headers"], setup["checking"], setup["bob_account"], "40.00")

    assert response.status_code == 201
    assert balance(db, setup["bob_account"]) == Decimal("1040.00")


def test_transfer_creates_a_debit_and_a_credit_with_the_same_reference(client, setup, db):
    response = transfer(
        client, setup["headers"], setup["checking"], setup["savings"], "10.00", description="Loyer"
    )

    reference = response.json()["reference"]
    rows = db.scalars(select(BankTransaction).where(BankTransaction.reference == reference)).all()
    by_type = {row.type: row for row in rows}
    assert set(by_type) == {"transfer_out", "transfer_in"}
    assert by_type["transfer_out"].account_id == setup["checking"].id
    assert by_type["transfer_in"].account_id == setup["savings"].id
    assert all(row.amount == Decimal("10.00") for row in rows)
    assert all(row.description == "Loyer" for row in rows)


def test_transfer_response_matches_the_request(client, setup):
    response = transfer(client, setup["headers"], setup["checking"], setup["savings"], "12.34")

    body = response.json()
    assert body["source_account_id"] == setup["checking"].id
    assert body["destination_account_id"] == setup["savings"].id
    assert Decimal(body["amount"]) == Decimal("12.34")
    assert body["currency"] == "EUR"
    assert body["status"] == "completed"
    assert body["reference"].startswith("TRF-")


def test_transfer_is_written_to_the_audit_log(client, setup, db):
    response = transfer(client, setup["headers"], setup["checking"], setup["savings"])

    logs = db.scalars(select(AuditLog).where(AuditLog.event_type == "transfer_completed")).all()
    assert len(logs) == 1
    assert logs[0].user_id == setup["alice"].id
    assert response.json()["reference"] in logs[0].description


def test_whole_balance_can_be_transferred(client, setup, db):
    response = transfer(client, setup["headers"], setup["checking"], setup["savings"], "1000.00")

    assert response.status_code == 201
    assert balance(db, setup["checking"]) == Decimal("0.00")


# ---------------- Virements refusés : rien ne bouge ----------------

def test_insufficient_funds_is_refused(client, setup, db):
    response = transfer(client, setup["headers"], setup["checking"], setup["savings"], "1000.01")

    assert response.status_code == 409
    assert response.json()["detail"] == "Insufficient funds"
    assert_nothing_moved(db, setup["checking"], setup["savings"])


def test_transfer_from_another_customer_account_is_refused(client, setup, db):
    response = transfer(client, setup["headers"], setup["bob_account"], setup["checking"])

    assert response.status_code == 404
    assert_nothing_moved(db, setup["bob_account"], setup["checking"])


def test_transfer_to_the_same_account_is_refused(client, setup, db):
    response = transfer(client, setup["headers"], setup["checking"], setup["checking"])

    assert response.status_code == 422
    assert_nothing_moved(db, setup["checking"])


@pytest.mark.xfail(
    strict=True,
    reason="BUG : un compte inexistant viole la clé étrangère de transfer_requests "
    "→ erreur 500 au lieu de 404. Vérifier l'existence des comptes AVANT "
    "d'enregistrer la clé d'idempotence.",
)
@pytest.mark.parametrize("missing", ["source", "destination"])
def test_unknown_account_is_refused_with_404(lenient_client, setup, db, missing):
    body = {
        "source_account_id": setup["checking"].id,
        "destination_account_id": setup["savings"].id,
        "amount": "10.00",
    }
    body[f"{missing}_account_id"] = 999999
    response = lenient_client.post(
        "/transfers", json=body, headers={**setup["headers"], "Idempotency-Key": f"unknown-{missing}"}
    )

    assert response.status_code == 404
    assert_nothing_moved(db, setup["checking"], setup["savings"])


@pytest.mark.parametrize("which", ["source", "destination"])
@pytest.mark.parametrize("status", ["blocked", "closed"])
def test_inactive_account_is_refused(client, setup, db, which, status):
    account = setup["checking"] if which == "source" else setup["savings"]
    account.status = status
    db.commit()

    response = transfer(client, setup["headers"], setup["checking"], setup["savings"])

    assert response.status_code == 409
    assert balance(db, setup["checking"]) == Decimal("1000.00")
    assert balance(db, setup["savings"]) == Decimal("1000.00")


def test_currency_mismatch_is_refused(client, setup, db, factory):
    usd_account = factory.account(setup["alice"].customer, currency="USD")

    response = transfer(client, setup["headers"], setup["checking"], usd_account)

    assert response.status_code == 409
    assert response.json()["detail"] == "Currency mismatch"
    assert balance(db, setup["checking"]) == Decimal("1000.00")


@pytest.mark.parametrize("amount", ["0", "0.00", "-10.00", "10.001", "abc", ""])
def test_invalid_amount_is_rejected(client, setup, db, amount):
    response = transfer(client, setup["headers"], setup["checking"], setup["savings"], amount)

    assert response.status_code == 422
    assert_nothing_moved(db, setup["checking"], setup["savings"])


def test_missing_idempotency_key_is_rejected(client, setup, db):
    response = client.post(
        "/transfers",
        json={"source_account_id": setup["checking"].id, "destination_account_id": setup["savings"].id, "amount": "10.00"},
        headers=setup["headers"],
    )

    assert response.status_code == 422
    assert_nothing_moved(db, setup["checking"], setup["savings"])


def test_transfer_without_token_is_refused(client, setup, db):
    response = client.post(
        "/transfers",
        json={"source_account_id": setup["checking"].id, "destination_account_id": setup["savings"].id, "amount": "10.00"},
        headers={"Idempotency-Key": "no-token"},
    )

    assert response.status_code == 401
    assert_nothing_moved(db, setup["checking"], setup["savings"])


@pytest.mark.parametrize("role", ["advisor", "admin"])
def test_only_customers_can_transfer(client, setup, factory, login, db, role):
    user = factory.advisor_user()[0] if role == "advisor" else factory.admin_user()

    response = transfer(client, login(user), setup["checking"], setup["savings"])

    assert response.status_code == 403
    assert_nothing_moved(db, setup["checking"], setup["savings"])


def test_failed_transfer_leaves_no_audit_log(client, setup, db):
    transfer(client, setup["headers"], setup["checking"], setup["savings"], "5000.00")

    assert count_rows(db, AuditLog) == 0


# ---------------- Idempotence : un double clic ne débite pas deux fois ----------------

def test_same_request_sent_twice_is_executed_once(client, setup, db):
    first = transfer(client, setup["headers"], setup["checking"], setup["savings"], "100.00", key="double-click")
    second = transfer(client, setup["headers"], setup["checking"], setup["savings"], "100.00", key="double-click")

    assert first.status_code == 201
    assert second.status_code == 201
    assert second.json()["reference"] == first.json()["reference"]
    assert balance(db, setup["checking"]) == Decimal("900.00")
    assert count_rows(db, BankTransaction) == 2


def test_same_key_with_different_amount_is_refused(client, setup, db):
    transfer(client, setup["headers"], setup["checking"], setup["savings"], "100.00", key="reused")

    response = transfer(client, setup["headers"], setup["checking"], setup["savings"], "999.00", key="reused")

    assert response.status_code == 409
    assert balance(db, setup["checking"]) == Decimal("900.00")


def test_same_key_with_different_destination_is_refused(client, setup, db):
    transfer(client, setup["headers"], setup["checking"], setup["savings"], key="reused-2")

    response = transfer(client, setup["headers"], setup["checking"], setup["bob_account"], key="reused-2")

    assert response.status_code == 409
    assert balance(db, setup["bob_account"]) == Decimal("1000.00")


def test_failed_transfer_does_not_burn_the_key(client, setup, db):
    """Un virement refusé (fonds insuffisants) peut être retenté avec la même clé."""
    refused = transfer(client, setup["headers"], setup["checking"], setup["savings"], "5000.00", key="retry")
    setup["checking"].balance = Decimal("6000.00")
    db.commit()

    retried = transfer(client, setup["headers"], setup["checking"], setup["savings"], "5000.00", key="retry")

    assert refused.status_code == 409
    assert retried.status_code == 201
    assert balance(db, setup["checking"]) == Decimal("1000.00")


def test_idempotency_keys_are_per_user(client, setup, login, factory, db):
    """La même clé chez deux utilisateurs différents donne deux virements distincts."""
    bob_headers = login(setup["bob"])
    bob_second = factory.account(setup["bob"].customer)

    alice_response = transfer(client, setup["headers"], setup["checking"], setup["savings"], key="shared")
    bob_response = transfer(client, bob_headers, setup["bob_account"], bob_second, key="shared")

    assert alice_response.status_code == bob_response.status_code == 201
    assert alice_response.json()["reference"] != bob_response.json()["reference"]


def test_replay_by_another_user_does_not_reveal_the_first_transfer(client, setup, login):
    transfer(client, setup["headers"], setup["checking"], setup["savings"], key="private")

    response = transfer(client, login(setup["bob"]), setup["checking"], setup["savings"], key="private")

    assert response.status_code == 404


@pytest.mark.parametrize("key", ["", "x" * 101])
def test_idempotency_key_length_is_bounded(client, setup, db, key):
    response = client.post(
        "/transfers",
        json={"source_account_id": setup["checking"].id, "destination_account_id": setup["savings"].id, "amount": "1.00"},
        headers={**setup["headers"], "Idempotency-Key": key},
    )

    assert response.status_code == 422
    assert_nothing_moved(db, setup["checking"], setup["savings"])


# Le virement en deux étapes (l'agent prépare, le client confirme) est testé dans
# test_mcp_server.py : prepare_transfer ne déplace aucun argent, POST /transfers exécute.
