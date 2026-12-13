"""Tests des souscriptions et résiliations de produits bancaires.

Tests d'intégration : vraie API, base PostgreSQL de test.
"""

import pytest
from sqlalchemy import func, select

from backend.models.subscriptions import Subscription


@pytest.fixture
def sub_setup(factory, login):
    advisor_user, advisor = factory.advisor_user()
    owner, customer = factory.customer_user(advisor=advisor)
    return dict(
        owner=owner,
        headers=login(owner),
        customer=customer,
        advisor_headers=login(advisor_user),
        product=factory.product(),
    )


def subscribe(client, headers, product_id):
    return client.post("/subscriptions", json={"product_id": product_id}, headers=headers)


def active_subscriptions(db, customer):
    db.expire_all()
    return db.scalar(
        select(func.count()).select_from(Subscription).where(
            Subscription.customer_id == customer.id, Subscription.status == "active"
        )
    )


# ---------------- Souscription ----------------

def test_customer_can_subscribe_to_an_active_product(client, sub_setup, db):
    response = subscribe(client, sub_setup["headers"], sub_setup["product"].id)

    assert response.status_code == 201, response.text
    assert response.json()["customer_id"] == sub_setup["customer"].id
    assert active_subscriptions(db, sub_setup["customer"]) == 1


def test_same_product_cannot_be_subscribed_twice(client, sub_setup, db):
    subscribe(client, sub_setup["headers"], sub_setup["product"].id)

    response = subscribe(client, sub_setup["headers"], sub_setup["product"].id)

    assert response.status_code == 409
    assert active_subscriptions(db, sub_setup["customer"]) == 1


def test_inactive_product_cannot_be_subscribed(client, sub_setup, factory, db):
    retired = factory.product(status="retired")

    response = subscribe(client, sub_setup["headers"], retired.id)

    assert response.status_code == 409
    assert active_subscriptions(db, sub_setup["customer"]) == 0


def test_unknown_product_returns_404(client, sub_setup):
    assert subscribe(client, sub_setup["headers"], 999999).status_code == 404


@pytest.mark.parametrize("product_id", [0, -1, "abc", None])
def test_invalid_product_id_is_rejected(client, sub_setup, product_id):
    assert subscribe(client, sub_setup["headers"], product_id).status_code == 422


def test_inactive_customer_cannot_subscribe(client, sub_setup, db):
    sub_setup["customer"].status = "closed"
    db.commit()

    response = subscribe(client, sub_setup["headers"], sub_setup["product"].id)

    assert response.status_code == 409


def test_advisor_can_subscribe_their_customer(client, sub_setup, db):
    response = client.post(
        f"/advisors/me/customers/{sub_setup['customer'].id}/subscriptions",
        json={"product_id": sub_setup["product"].id},
        headers=sub_setup["advisor_headers"],
    )

    assert response.status_code == 201
    assert active_subscriptions(db, sub_setup["customer"]) == 1


def test_advisor_cannot_subscribe_another_advisor_customer(client, sub_setup, factory, db):
    _, stranger = factory.customer_user(advisor=factory.advisor())

    response = client.post(
        f"/advisors/me/customers/{stranger.id}/subscriptions",
        json={"product_id": sub_setup["product"].id},
        headers=sub_setup["advisor_headers"],
    )

    assert response.status_code == 404
    assert active_subscriptions(db, stranger) == 0


def test_customer_cannot_use_the_advisor_subscription_route(client, sub_setup):
    response = client.post(
        f"/advisors/me/customers/{sub_setup['customer'].id}/subscriptions",
        json={"product_id": sub_setup["product"].id},
        headers=sub_setup["headers"],
    )

    assert response.status_code == 403


# ---------------- Résiliation ----------------

def cancel(client, headers, subscription):
    return client.patch(f"/subscriptions/{subscription.id}/cancel", headers=headers)


def test_customer_can_cancel_their_subscription(client, sub_setup, factory, db):
    subscription = factory.subscription(sub_setup["customer"], sub_setup["product"])

    response = cancel(client, sub_setup["headers"], subscription)

    assert response.status_code == 200
    db.refresh(subscription)
    assert subscription.status == "cancelled"
    assert subscription.end_date is not None


def test_customer_cannot_cancel_someone_else_subscription(client, sub_setup, factory, db):
    _, stranger = factory.customer_user()
    subscription = factory.subscription(stranger, sub_setup["product"])

    response = cancel(client, sub_setup["headers"], subscription)

    assert response.status_code == 404
    db.refresh(subscription)
    assert subscription.status == "active"


def test_subscription_with_an_active_card_cannot_be_cancelled(client, sub_setup, factory, db):
    subscription = factory.subscription(sub_setup["customer"], sub_setup["product"])
    factory.card(factory.account(sub_setup["customer"]), subscription_id=subscription.id)

    response = cancel(client, sub_setup["headers"], subscription)

    assert response.status_code == 409
    db.refresh(subscription)
    assert subscription.status == "active"


def test_cancelled_subscription_cannot_be_cancelled_again(client, sub_setup, factory):
    subscription = factory.subscription(sub_setup["customer"], sub_setup["product"], status="cancelled")

    assert cancel(client, sub_setup["headers"], subscription).status_code == 409


def test_advisor_cannot_cancel_through_another_customer_url(client, sub_setup, factory, db):
    """Le dossier dans l'URL doit être celui du propriétaire de l'abonnement."""
    victim_subscription = factory.subscription(sub_setup["customer"], sub_setup["product"])
    advisor = sub_setup["owner"].customer.advisor
    _, other_customer = factory.customer_user(advisor=advisor)

    response = client.patch(
        f"/advisors/me/customers/{other_customer.id}/subscriptions/{victim_subscription.id}/cancel",
        headers=sub_setup["advisor_headers"],
    )

    assert response.status_code == 404
    db.refresh(victim_subscription)
    assert victim_subscription.status == "active"
