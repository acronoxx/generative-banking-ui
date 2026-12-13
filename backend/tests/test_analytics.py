"""Tests des statistiques de dépenses (/analytics/expenses/...).

Tests d'intégration : vraie API, base PostgreSQL de test.
"""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

import pytest

ROUTES = ["/analytics/expenses/summary", "/analytics/expenses/by-category", "/analytics/expenses/monthly"]


@pytest.fixture
def spender(factory, login):
    user, customer = factory.customer_user()
    account = factory.account(customer)
    return dict(user=user, headers=login(user), account=account)


def today_range():
    today = date.today().isoformat()
    return {"start_date": today, "end_date": today}


def test_summary_counts_only_real_expenses(client, spender, factory):
    account = spender["account"]
    factory.transaction(account, type="card_payment", amount="30.00")
    factory.transaction(account, type="direct_debit", amount="20.00")
    factory.transaction(account, type="salary", amount="2000.00")
    factory.transaction(account, type="card_payment", amount="999.00", status="pending")

    response = client.get(ROUTES[0], params=today_range(), headers=spender["headers"])

    assert response.status_code == 200, response.text
    body = response.json()
    assert Decimal(body["total_expenses"]) == Decimal("50.00")
    assert body["transaction_count"] == 2
    assert body["currency"] == "EUR"


def test_expenses_outside_the_period_are_ignored(client, spender, factory):
    last_year = datetime.now(timezone.utc) - timedelta(days=365)
    factory.transaction(spender["account"], amount="777.00", transaction_date=last_year)

    response = client.get(ROUTES[0], params=today_range(), headers=spender["headers"])

    assert response.json()["transaction_count"] == 0


@pytest.mark.parametrize("route", ROUTES)
def test_start_after_end_is_rejected(client, spender, route):
    response = client.get(
        route,
        params={"start_date": date.today().isoformat(), "end_date": (date.today() - timedelta(days=1)).isoformat()},
        headers=spender["headers"],
    )

    assert response.status_code == 422


@pytest.mark.parametrize("route", ROUTES)
def test_dates_are_required(client, spender, route):
    assert client.get(route, headers=spender["headers"]).status_code == 422


@pytest.mark.parametrize("route", ROUTES)
@pytest.mark.parametrize("role", ["advisor", "admin"])
def test_only_customers_have_expense_statistics(client, factory, login, route, role):
    user = factory.advisor_user()[0] if role == "advisor" else factory.admin_user()

    response = client.get(route, params=today_range(), headers=login(user))

    assert response.status_code == 403


@pytest.mark.parametrize("route", ROUTES)
def test_statistics_require_a_token(client, route):
    assert client.get(route, params=today_range()).status_code == 401
