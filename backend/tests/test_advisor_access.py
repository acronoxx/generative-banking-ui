"""Tests des accès conseiller et administrateur.

* Un conseiller ne voit et ne modifie que SES clients.
* Seul l'administrateur lit le journal d'audit.

Tests d'intégration : vraie API, base PostgreSQL de test.
"""

import pytest
from sqlalchemy import select

from backend.models.audit_log import AuditLog


@pytest.fixture
def advisors(factory, login):
    """Deux conseillers ; chacun a deux clients."""
    data = {}
    for name in ("mine", "other"):
        user, advisor = factory.advisor_user()
        customers = [factory.customer_user(advisor=advisor)[1] for _ in range(2)]
        data[name] = dict(user=user, advisor=advisor, customers=customers)
    data["headers"] = login(data["mine"]["user"])
    return data


# ---------------- Profil et liste de clients ----------------

def test_advisor_sees_their_own_profile(client, advisors):
    response = client.get("/advisors/me", headers=advisors["headers"])

    assert response.status_code == 200
    assert response.json()["id"] == advisors["mine"]["advisor"].id


def test_advisor_lists_only_their_customers(client, advisors):
    response = client.get("/advisors/me/customers", headers=advisors["headers"])

    assert response.status_code == 200
    ids = {customer["id"] for customer in response.json()}
    assert ids == {customer.id for customer in advisors["mine"]["customers"]}


def test_advisor_sees_the_details_of_their_customer(client, advisors):
    customer = advisors["mine"]["customers"][0]

    response = client.get(f"/advisors/me/customers/{customer.id}", headers=advisors["headers"])

    assert response.status_code == 200
    assert response.json()["email"] == customer.email


def test_viewing_a_customer_file_is_logged(client, advisors, db):
    customer = advisors["mine"]["customers"][0]

    client.get(f"/advisors/me/customers/{customer.id}", headers=advisors["headers"])

    db.expire_all()
    log = db.scalar(select(AuditLog).where(AuditLog.event_type == "advisor_customer_access"))
    assert log is not None
    assert log.user_id == advisors["mine"]["user"].id
    assert f"Customer ID: {customer.id}" in log.description


def test_advisor_cannot_see_another_advisor_customer(client, advisors, db):
    stranger = advisors["other"]["customers"][0]

    response = client.get(f"/advisors/me/customers/{stranger.id}", headers=advisors["headers"])

    assert response.status_code == 404
    db.expire_all()
    assert db.scalar(select(AuditLog)) is None


def test_inactive_advisor_is_refused(client, advisors, db):
    advisors["mine"]["advisor"].status = "inactive"
    db.commit()

    response = client.get("/advisors/me/customers", headers=advisors["headers"])

    assert response.status_code == 403


@pytest.mark.parametrize("limit", [0, 101, -1])
def test_customer_list_page_size_is_bounded(client, advisors, limit):
    response = client.get("/advisors/me/customers", params={"limit": limit}, headers=advisors["headers"])

    assert response.status_code == 422


@pytest.mark.parametrize("url", ["/advisors/me", "/advisors/me/customers", "/advisors/me/customers/1"])
def test_customers_cannot_use_advisor_routes(client, factory, login, url):
    user, _ = factory.customer_user()

    response = client.get(url, headers=login(user))

    assert response.status_code == 403


@pytest.mark.xfail(
    strict=True,
    reason="BUG : le schéma AdvisorCustomerResponse impose phone: str alors que "
    "la colonne customers.phone accepte NULL → erreur 500 si un client n'a pas "
    "de téléphone. Passer le champ en str | None.",
)
def test_customer_without_phone_does_not_break_the_list(lenient_client, advisors, db):
    advisors["mine"]["customers"][0].phone = None
    db.commit()
    response = lenient_client.get("/advisors/me/customers", headers=advisors["headers"])

    assert response.status_code == 200


# ---------------- Modification d'un client ----------------

def update(client, headers, customer, **fields):
    return client.patch(f"/advisors/me/customers/{customer.id}", json=fields, headers=headers)


def test_advisor_can_update_their_customer(client, advisors, db):
    customer = advisors["mine"]["customers"][0]

    response = update(client, advisors["headers"], customer, city="Brest", postal_code="29200")

    assert response.status_code == 200
    db.refresh(customer)
    assert (customer.city, customer.postal_code) == ("Brest", "29200")


def test_customer_update_is_logged_with_the_changed_fields(client, advisors, db):
    customer = advisors["mine"]["customers"][0]

    update(client, advisors["headers"], customer, city="Brest")

    log = db.scalar(select(AuditLog).where(AuditLog.event_type == "customer_updated"))
    assert log is not None
    assert "city" in log.description


def test_advisor_cannot_update_another_advisor_customer(client, advisors, db):
    stranger = advisors["other"]["customers"][0]

    response = update(client, advisors["headers"], stranger, city="Ailleurs")

    assert response.status_code == 404
    db.refresh(stranger)
    assert stranger.city != "Ailleurs"


def test_customer_cannot_update_their_file_through_the_advisor_route(client, advisors, login, factory):
    user, customer = factory.customer_user(advisor=advisors["mine"]["advisor"])

    response = update(client, login(user), customer, city="Hack")

    assert response.status_code == 403


@pytest.mark.parametrize("field", ["email", "first_name", "last_name", "advisor_id", "status"])
def test_protected_fields_cannot_be_changed(client, advisors, db, field):
    """Seuls téléphone et adresse sont modifiables : le reste est ignoré."""
    customer = advisors["mine"]["customers"][0]
    before = getattr(customer, field)

    update(client, advisors["headers"], customer, **{field: "changed", "city": "Brest"})

    db.refresh(customer)
    assert getattr(customer, field) == before


def test_empty_customer_update_is_rejected(client, advisors):
    response = update(client, advisors["headers"], advisors["mine"]["customers"][0])

    assert response.status_code == 422


@pytest.mark.parametrize("country", [None, ""])
def test_country_cannot_be_emptied(client, advisors, country):
    response = update(client, advisors["headers"], advisors["mine"]["customers"][0], country=country)

    assert response.status_code == 422


def test_too_long_values_are_rejected(client, advisors):
    response = update(client, advisors["headers"], advisors["mine"]["customers"][0], phone="0" * 31)

    assert response.status_code == 422


# ---------------- Journal d'audit (admin uniquement) ----------------

def test_admin_can_read_the_audit_log(client, factory, login):
    response = client.get("/admin/audit-logs", headers=login(factory.admin_user()))

    assert response.status_code == 200


def test_audit_log_can_be_filtered_by_event_type(client, advisors, factory, login):
    customer = advisors["mine"]["customers"][0]
    update(client, advisors["headers"], customer, city="Brest")
    client.get(f"/advisors/me/customers/{customer.id}", headers=advisors["headers"])

    response = client.get(
        "/admin/audit-logs", params={"event_type": "customer_updated"}, headers=login(factory.admin_user())
    )

    assert [log["event_type"] for log in response.json()] == ["customer_updated"]


@pytest.mark.parametrize("role", ["customer", "advisor"])
def test_only_admin_can_read_the_audit_log(client, factory, login, role):
    user = factory.customer_user()[0] if role == "customer" else factory.advisor_user()[0]

    response = client.get("/admin/audit-logs", headers=login(user))

    assert response.status_code == 403


def test_audit_log_requires_a_token(client):
    assert client.get("/admin/audit-logs").status_code == 401
