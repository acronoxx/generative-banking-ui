"""Tests unitaires des schémas d'entrée (app/schemas/).

C'est la première barrière contre des valeurs absurdes envoyées par un utilisateur
ou générées par l'agent IA (risque R4). Aucun serveur, aucune base de données :
on crée l'objet et on vérifie qu'il est accepté ou refusé.
"""

from decimal import Decimal

import pytest
from pydantic import ValidationError

from backend.app.schemas.auth import LoginRequest
from backend.app.schemas.card_updates import CardLimitsUpdate, CardStatusUpdate
from backend.app.schemas.customer_updates import CustomerUpdate
from backend.app.schemas.subscription_updates import SubscriptionCreate
from backend.app.schemas.transaction_disputes import DisputeCreate, DisputeReview


# ---------------- Connexion ----------------

def test_valid_login_request_is_accepted():
    request = LoginRequest(email="client@bank.test", pin="123456")

    assert request.email == "client@bank.test"


@pytest.mark.parametrize(
    "data",
    [
        {"email": "ab", "pin": "123456"},
        {"email": "a" * 256, "pin": "123456"},
        {"email": "client@bank.test"},
        {"pin": "123456"},
    ],
)
def test_invalid_login_request_is_rejected(data):
    with pytest.raises(ValidationError):
        LoginRequest(**data)


# ---------------- Statut de carte ----------------

@pytest.mark.parametrize("status", ["active", "blocked"])
def test_card_status_accepts_active_and_blocked(status):
    assert CardStatusUpdate(status=status).status == status


@pytest.mark.parametrize("status", ["cancelled", "Active", "BLOCKED", "", None, 1])
def test_card_status_rejects_anything_else(status):
    with pytest.raises(ValidationError):
        CardStatusUpdate(status=status)


# ---------------- Plafonds de carte ----------------

def test_card_limits_accept_a_partial_update():
    update = CardLimitsUpdate(daily_payment_limit=Decimal("300.00"))

    assert update.model_dump(exclude_unset=True) == {"daily_payment_limit": Decimal("300.00")}


def test_card_limit_of_zero_is_allowed():
    """Un plafond à 0 revient à interdire les paiements : c'est autorisé."""
    assert CardLimitsUpdate(daily_withdrawal_limit=Decimal("0")).daily_withdrawal_limit == 0


@pytest.mark.parametrize(
    "field", ["daily_payment_limit", "monthly_payment_limit", "daily_withdrawal_limit"]
)
@pytest.mark.parametrize("value", [Decimal("-0.01"), Decimal("1.001"), Decimal("1e14")])
def test_card_limits_reject_invalid_amounts(field, value):
    with pytest.raises(ValidationError):
        CardLimitsUpdate(**{field: value})


# ---------------- Modification d'un client ----------------

def test_customer_update_keeps_only_allowed_fields():
    update = CustomerUpdate(city="Brest", email="pirate@evil.test", advisor_id=1)

    assert update.model_dump(exclude_unset=True) == {"city": "Brest"}


@pytest.mark.parametrize(
    "field, max_length",
    [("phone", 30), ("address", 255), ("city", 100), ("postal_code", 20), ("country", 100)],
)
def test_customer_update_rejects_too_long_values(field, max_length):
    CustomerUpdate(**{field: "x" * max_length})

    with pytest.raises(ValidationError):
        CustomerUpdate(**{field: "x" * (max_length + 1)})


# ---------------- Contestations ----------------

def test_valid_dispute_is_accepted():
    dispute = DisputeCreate(reason="duplicate_payment", description="Débité deux fois.")

    assert dispute.reason == "duplicate_payment"


@pytest.mark.parametrize(
    "reason",
    ["unauthorized_transaction", "duplicate_payment", "incorrect_amount", "service_not_received", "other"],
)
def test_every_documented_reason_is_accepted(reason):
    assert DisputeCreate(reason=reason, description="Description valable.").reason == reason


@pytest.mark.parametrize(
    "data",
    [
        {"reason": "refund_me", "description": "Description valable."},
        {"reason": "other", "description": "123456789"},
        {"reason": "other", "description": "x" * 2001},
        {"reason": "other"},
    ],
)
def test_invalid_dispute_is_rejected(data):
    with pytest.raises(ValidationError):
        DisputeCreate(**data)


@pytest.mark.parametrize("status", ["under_review", "approved", "rejected"])
def test_review_accepts_the_three_decisions(status):
    assert DisputeReview(status=status, advisor_comment="Vérifié.").status == status


@pytest.mark.parametrize(
    "data",
    [
        {"status": "pending", "advisor_comment": "Retour en arrière."},
        {"status": "approved", "advisor_comment": "ok"},
        {"status": "approved", "advisor_comment": "x" * 2001},
        {"status": "approved"},
    ],
)
def test_invalid_review_is_rejected(data):
    with pytest.raises(ValidationError):
        DisputeReview(**data)


# ---------------- Souscription ----------------

def test_valid_subscription_is_accepted():
    assert SubscriptionCreate(product_id=3).product_id == 3


@pytest.mark.parametrize("product_id", [0, -5, "abc", None])
def test_invalid_product_id_is_rejected(product_id):
    with pytest.raises(ValidationError):
        SubscriptionCreate(product_id=product_id)
