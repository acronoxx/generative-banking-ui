"""Tests des contestations d'opérations et des remboursements.

Parcours : le client conteste → le conseiller passe en « under_review »
→ il approuve (remboursement automatique) ou refuse.

Tests d'intégration : vraie API, base PostgreSQL de test.
"""

from decimal import Decimal

import pytest
from sqlalchemy import func, select

from backend.models.transactions import BankTransaction

REASON = {"reason": "unauthorized_transaction", "description": "Je ne reconnais pas ce paiement."}


@pytest.fixture
def dispute_setup(factory, login):
    advisor_user, advisor = factory.advisor_user()
    owner, customer = factory.customer_user(advisor=advisor)
    account = factory.account(customer, balance="500.00")
    payment = factory.transaction(account, type="card_payment", amount="80.00")
    return dict(
        owner=owner,
        owner_headers=login(owner),
        customer=customer,
        account=account,
        payment=payment,
        advisor_user=advisor_user,
        advisor_headers=login(advisor_user),
    )


def open_dispute(client, headers, transaction, body=REASON):
    return client.post(f"/transactions/{transaction.id}/disputes", json=body, headers=headers)


def review(client, setup, dispute_id, status, comment="Dossier vérifié."):
    return client.patch(
        f"/advisors/me/customers/{setup['customer'].id}/disputes/{dispute_id}",
        json={"status": status, "advisor_comment": comment},
        headers=setup["advisor_headers"],
    )


def refunds(db):
    db.expire_all()
    return db.scalar(select(func.count()).select_from(BankTransaction).where(BankTransaction.type == "refund"))


# ---------------- Ouverture d'une contestation ----------------

def test_customer_can_dispute_their_card_payment(client, dispute_setup):
    response = open_dispute(client, dispute_setup["owner_headers"], dispute_setup["payment"])

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["status"] == "pending"
    assert body["customer_id"] == dispute_setup["customer"].id
    assert body["refund_transaction_id"] is None


def test_customer_cannot_dispute_someone_else_transaction(client, dispute_setup, factory, login):
    stranger, _ = factory.customer_user()

    response = open_dispute(client, login(stranger), dispute_setup["payment"])

    assert response.status_code == 404


def test_same_transaction_cannot_be_disputed_twice(client, dispute_setup):
    open_dispute(client, dispute_setup["owner_headers"], dispute_setup["payment"])

    response = open_dispute(client, dispute_setup["owner_headers"], dispute_setup["payment"])

    assert response.status_code == 409


@pytest.mark.parametrize("tx_type", ["salary", "transfer_in", "refund"])
def test_incoming_money_cannot_be_disputed(client, dispute_setup, factory, tx_type):
    incoming = factory.transaction(dispute_setup["account"], type=tx_type)

    response = open_dispute(client, dispute_setup["owner_headers"], incoming)

    assert response.status_code == 409


def test_pending_transaction_cannot_be_disputed(client, dispute_setup, factory):
    pending = factory.transaction(dispute_setup["account"], status="pending")

    response = open_dispute(client, dispute_setup["owner_headers"], pending)

    assert response.status_code == 409


@pytest.mark.parametrize(
    "body",
    [
        {"reason": "i_want_money", "description": "Description assez longue."},
        {"reason": "other", "description": "court"},
        {"reason": "other", "description": "x" * 2001},
        {"description": "Il manque la raison ici."},
    ],
)
def test_invalid_dispute_request_is_rejected(client, dispute_setup, body):
    response = open_dispute(client, dispute_setup["owner_headers"], dispute_setup["payment"], body)

    assert response.status_code == 422


def test_advisor_cannot_open_a_dispute_for_a_customer(client, dispute_setup):
    response = open_dispute(client, dispute_setup["advisor_headers"], dispute_setup["payment"])

    assert response.status_code == 403


def test_customer_only_lists_their_own_disputes(client, dispute_setup, factory, login):
    open_dispute(client, dispute_setup["owner_headers"], dispute_setup["payment"])
    stranger, _ = factory.customer_user()

    mine = client.get("/disputes", headers=dispute_setup["owner_headers"]).json()
    theirs = client.get("/disputes", headers=login(stranger)).json()

    assert len(mine) == 1
    assert theirs == []


def test_customer_cannot_read_someone_else_dispute(client, dispute_setup, factory, login):
    dispute_id = open_dispute(client, dispute_setup["owner_headers"], dispute_setup["payment"]).json()["id"]
    stranger, _ = factory.customer_user()

    response = client.get(f"/disputes/{dispute_id}", headers=login(stranger))

    assert response.status_code == 404


# ---------------- Traitement par le conseiller ----------------

@pytest.fixture
def dispute_id(client, dispute_setup):
    return open_dispute(client, dispute_setup["owner_headers"], dispute_setup["payment"]).json()["id"]


def test_dispute_must_be_reviewed_before_approval(client, dispute_setup, dispute_id, db):
    response = review(client, dispute_setup, dispute_id, "approved")

    assert response.status_code == 409
    assert refunds(db) == 0


def test_approved_dispute_refunds_the_customer_once(client, dispute_setup, dispute_id, db):
    review(client, dispute_setup, dispute_id, "under_review")

    response = review(client, dispute_setup, dispute_id, "approved")

    assert response.status_code == 200, response.text
    assert response.json()["refund_transaction_id"] is not None
    db.refresh(dispute_setup["account"])
    assert dispute_setup["account"].balance == Decimal("580.00")
    assert refunds(db) == 1


def test_closed_dispute_cannot_be_reviewed_again(client, dispute_setup, dispute_id, db):
    review(client, dispute_setup, dispute_id, "under_review")
    review(client, dispute_setup, dispute_id, "approved")

    again = review(client, dispute_setup, dispute_id, "approved")

    assert again.status_code == 409
    db.refresh(dispute_setup["account"])
    assert dispute_setup["account"].balance == Decimal("580.00")
    assert refunds(db) == 1


def test_rejected_dispute_refunds_nothing(client, dispute_setup, dispute_id, db):
    review(client, dispute_setup, dispute_id, "under_review")

    response = review(client, dispute_setup, dispute_id, "rejected")

    assert response.status_code == 200
    assert response.json()["refund_transaction_id"] is None
    db.refresh(dispute_setup["account"])
    assert dispute_setup["account"].balance == Decimal("500.00")


def test_refund_is_blocked_if_the_account_is_closed(client, dispute_setup, dispute_id, db):
    review(client, dispute_setup, dispute_id, "under_review")
    dispute_setup["account"].status = "closed"
    db.commit()

    response = review(client, dispute_setup, dispute_id, "approved")

    assert response.status_code == 409
    assert refunds(db) == 0


def test_other_advisor_cannot_review_the_dispute(client, dispute_setup, dispute_id, factory, login, db):
    other_advisor, _ = factory.advisor_user()

    response = client.patch(
        f"/advisors/me/customers/{dispute_setup['customer'].id}/disputes/{dispute_id}",
        json={"status": "under_review", "advisor_comment": "Pas mon client."},
        headers=login(other_advisor),
    )

    assert response.status_code == 404


def test_customer_cannot_review_their_own_dispute(client, dispute_setup, dispute_id, db):
    response = client.patch(
        f"/advisors/me/customers/{dispute_setup['customer'].id}/disputes/{dispute_id}",
        json={"status": "approved", "advisor_comment": "Je m'approuve."},
        headers=dispute_setup["owner_headers"],
    )

    assert response.status_code == 403
    assert refunds(db) == 0


def test_dispute_cannot_be_reviewed_through_another_customer_url(client, dispute_setup, dispute_id, factory, db):
    """Le conseiller ne peut pas traiter la contestation via le dossier d'un autre de ses clients."""
    advisor = dispute_setup["advisor_user"].advisor
    _, other_customer = factory.customer_user(advisor=advisor)

    response = client.patch(
        f"/advisors/me/customers/{other_customer.id}/disputes/{dispute_id}",
        json={"status": "under_review", "advisor_comment": "Mauvais dossier."},
        headers=dispute_setup["advisor_headers"],
    )

    assert response.status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {"status": "pending", "advisor_comment": "Retour en arrière."},
        {"status": "approved", "advisor_comment": "ok"},
        {"status": "approved"},
    ],
)
def test_invalid_review_request_is_rejected(client, dispute_setup, dispute_id, body):
    response = client.patch(
        f"/advisors/me/customers/{dispute_setup['customer'].id}/disputes/{dispute_id}",
        json=body,
        headers=dispute_setup["advisor_headers"],
    )

    assert response.status_code == 422
