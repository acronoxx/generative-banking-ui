"""Tests de gestion des cartes (PATCH /cards/{id}/status et /cards/{id}/limits).

Qui peut agir sur une carte :
* le client titulaire ;
* le conseiller (actif) de ce client ;
* personne d'autre (autre client, autre conseiller, admin).

Tests d'intégration : vraie API, base PostgreSQL de test.
"""

from decimal import Decimal

import pytest
from sqlalchemy import select

from backend.models.audit_log import AuditLog


@pytest.fixture
def card_setup(factory):
    advisor_user, advisor = factory.advisor_user()
    owner, customer = factory.customer_user(advisor=advisor)
    card = factory.card(factory.account(customer))
    return dict(owner=owner, customer=customer, card=card, advisor_user=advisor_user, advisor=advisor)


def block(client, headers, card, status="blocked"):
    return client.patch(f"/cards/{card.id}/status", json={"status": status}, headers=headers)


def set_limits(client, headers, card, **limits):
    return client.patch(f"/cards/{card.id}/limits", json=limits, headers=headers)


def card_status(db, card):
    db.refresh(card)
    return card.status


# ---------------- Blocage / déblocage ----------------

def test_owner_can_block_their_card(client, card_setup, login, db):
    response = block(client, login(card_setup["owner"]), card_setup["card"])

    assert response.status_code == 200
    assert response.json()["status"] == "blocked"
    assert card_status(db, card_setup["card"]) == "blocked"


def test_owner_can_unblock_their_card(client, card_setup, login, db):
    card_setup["card"].status = "blocked"
    db.commit()

    response = block(client, login(card_setup["owner"]), card_setup["card"], "active")

    assert response.status_code == 200
    assert card_status(db, card_setup["card"]) == "active"


def test_assigned_advisor_can_block_the_card(client, card_setup, login, db):
    response = block(client, login(card_setup["advisor_user"]), card_setup["card"])

    assert response.status_code == 200
    assert card_status(db, card_setup["card"]) == "blocked"


def test_blocking_is_written_to_the_audit_log(client, card_setup, login, db):
    block(client, login(card_setup["owner"]), card_setup["card"])

    log = db.scalar(select(AuditLog).where(AuditLog.event_type == "card_status_updated"))
    assert log is not None
    assert log.user_id == card_setup["owner"].id
    assert f"Card ID: {card_setup['card'].id}" in log.description


def test_blocking_an_already_blocked_card_writes_no_log(client, card_setup, login, db):
    card_setup["card"].status = "blocked"
    db.commit()

    response = block(client, login(card_setup["owner"]), card_setup["card"])

    assert response.status_code == 200
    assert db.scalar(select(AuditLog)) is None


def test_response_does_not_expose_the_card_number(client, card_setup, login):
    card = card_setup["card"]

    response = block(client, login(card_setup["owner"]), card)

    assert card.card_number_test not in response.text
    assert card.card_token not in response.text


# ---------------- Personnes non autorisées ----------------

def test_other_customer_cannot_block_the_card(client, card_setup, factory, login, db):
    stranger, _ = factory.customer_user()

    response = block(client, login(stranger), card_setup["card"])

    assert response.status_code == 404
    assert card_status(db, card_setup["card"]) == "active"


def test_other_advisor_cannot_block_the_card(client, card_setup, factory, login, db):
    other_advisor, _ = factory.advisor_user()

    response = block(client, login(other_advisor), card_setup["card"])

    assert response.status_code == 404
    assert card_status(db, card_setup["card"]) == "active"


def test_inactive_advisor_cannot_block_the_card(client, card_setup, login, db):
    headers = login(card_setup["advisor_user"])
    card_setup["advisor"].status = "inactive"
    db.commit()

    response = block(client, headers, card_setup["card"])

    assert response.status_code == 403
    assert card_status(db, card_setup["card"]) == "active"


def test_admin_cannot_block_a_customer_card(client, card_setup, factory, login, db):
    response = block(client, login(factory.admin_user()), card_setup["card"])

    assert response.status_code == 403
    assert card_status(db, card_setup["card"]) == "active"


def test_card_update_without_token_is_refused(client, card_setup, db):
    response = client.patch(f"/cards/{card_setup['card'].id}/status", json={"status": "blocked"})

    assert response.status_code == 401
    assert card_status(db, card_setup["card"]) == "active"


# ---------------- Statuts interdits ----------------

@pytest.mark.parametrize("current", ["cancelled", "expired", "lost"])
def test_closed_card_cannot_be_reactivated(client, card_setup, login, db, current):
    card_setup["card"].status = current
    db.commit()

    response = block(client, login(card_setup["owner"]), card_setup["card"], "active")

    assert response.status_code == 409
    assert card_status(db, card_setup["card"]) == current


@pytest.mark.parametrize("status", ["cancelled", "deleted", "ACTIVE", "", None])
def test_only_active_or_blocked_can_be_requested(client, card_setup, login, db, status):
    response = block(client, login(card_setup["owner"]), card_setup["card"], status)

    assert response.status_code == 422
    assert card_status(db, card_setup["card"]) == "active"


# ---------------- Plafonds ----------------

def test_owner_can_change_limits(client, card_setup, login, db):
    response = set_limits(
        client, login(card_setup["owner"]), card_setup["card"], daily_payment_limit="800.00"
    )

    assert response.status_code == 200
    db.refresh(card_setup["card"])
    assert card_setup["card"].daily_payment_limit == Decimal("800.00")
    assert card_setup["card"].monthly_payment_limit == Decimal("2000.00")


def test_daily_limit_cannot_exceed_monthly_limit(client, card_setup, login, db):
    response = set_limits(
        client, login(card_setup["owner"]), card_setup["card"], daily_payment_limit="2500.00"
    )

    assert response.status_code == 422
    db.refresh(card_setup["card"])
    assert card_setup["card"].daily_payment_limit == Decimal("500.00")


def test_monthly_limit_cannot_go_below_daily_limit(client, card_setup, login):
    response = set_limits(
        client, login(card_setup["owner"]), card_setup["card"], monthly_payment_limit="100.00"
    )

    assert response.status_code == 422


@pytest.mark.parametrize("value", ["-1.00", "10.001", "abc"])
def test_invalid_limit_values_are_rejected(client, card_setup, login, value):
    response = set_limits(client, login(card_setup["owner"]), card_setup["card"], daily_withdrawal_limit=value)

    assert response.status_code == 422


def test_null_limit_is_rejected(client, card_setup, login):
    response = set_limits(client, login(card_setup["owner"]), card_setup["card"], daily_payment_limit=None)

    assert response.status_code == 422


def test_empty_limit_update_is_rejected(client, card_setup, login):
    response = set_limits(client, login(card_setup["owner"]), card_setup["card"])

    assert response.status_code == 422


def test_limits_of_a_blocked_card_cannot_change(client, card_setup, login, db):
    card_setup["card"].status = "blocked"
    db.commit()

    response = set_limits(client, login(card_setup["owner"]), card_setup["card"], daily_payment_limit="100.00")

    assert response.status_code == 409


def test_other_customer_cannot_change_limits(client, card_setup, factory, login, db):
    stranger, _ = factory.customer_user()

    response = set_limits(client, login(stranger), card_setup["card"], daily_payment_limit="1.00")

    assert response.status_code == 404
    db.refresh(card_setup["card"])
    assert card_setup["card"].daily_payment_limit == Decimal("500.00")


def test_limit_change_is_written_to_the_audit_log(client, card_setup, login, db):
    set_limits(client, login(card_setup["owner"]), card_setup["card"], daily_withdrawal_limit="150.00")

    log = db.scalar(select(AuditLog).where(AuditLog.event_type == "card_limits_updated"))
    assert log is not None
    assert "daily_withdrawal_limit" in log.description
