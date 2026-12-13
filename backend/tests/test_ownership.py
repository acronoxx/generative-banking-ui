"""Tests de propriété des données : un client n'atteint QUE ses propres données.

Pour chaque route de lecture, on crée deux clients (Alice et Bob) et on vérifie
qu'Alice ne voit jamais rien de Bob. La réponse attendue est 404 et non 403 :
l'API ne doit même pas confirmer que la ressource de quelqu'un d'autre existe.

Tests d'intégration : vraie API, base PostgreSQL de test.
"""

import pytest


@pytest.fixture
def alice_and_bob(factory, login):
    """Deux clients avec chacun un compte, une carte, une opération et un abonnement."""
    data = {}
    for name in ("alice", "bob"):
        user, customer = factory.customer_user()
        account = factory.account(customer)
        card = factory.card(account)
        transaction = factory.transaction(account, card_id=card.id)
        subscription = factory.subscription(customer, factory.product())
        data[name] = dict(
            user=user,
            customer=customer,
            account=account,
            card=card,
            transaction=transaction,
            subscription=subscription,
        )
    data["alice"]["headers"] = login(data["alice"]["user"])
    return data


# ---------------- Les listes ne contiennent que mes données ----------------

def test_list_accounts_returns_only_own_accounts(client, alice_and_bob, factory):
    alice = alice_and_bob["alice"]
    second_account = factory.account(alice["customer"])

    response = client.get("/accounts", headers=alice["headers"])

    assert response.status_code == 200
    ids = {account["id"] for account in response.json()}
    assert ids == {alice["account"].id, second_account.id}


def test_list_cards_returns_only_own_cards(client, alice_and_bob):
    alice = alice_and_bob["alice"]

    response = client.get("/cards", headers=alice["headers"])

    assert response.status_code == 200
    assert [card["id"] for card in response.json()] == [alice["card"].id]


def test_list_subscriptions_returns_only_own_subscriptions(client, alice_and_bob):
    alice = alice_and_bob["alice"]

    response = client.get("/subscriptions", headers=alice["headers"])

    assert response.status_code == 200
    assert [sub["id"] for sub in response.json()] == [alice["subscription"].id]


def test_own_account_transactions_are_visible(client, alice_and_bob):
    alice = alice_and_bob["alice"]

    response = client.get(
        f"/accounts/{alice['account'].id}/transactions", headers=alice["headers"]
    )

    assert response.status_code == 200
    assert [tx["id"] for tx in response.json()] == [alice["transaction"].id]


# ---------------- Les données de Bob sont introuvables pour Alice ----------------

@pytest.mark.parametrize(
    "url_template",
    [
        "/accounts/{account}/transactions",
        "/transactions/{transaction}",
        "/cards/{card}",
        "/cards/{card}/transactions",
        "/subscriptions/{subscription}",
    ],
)
def test_other_customer_data_is_not_found(client, alice_and_bob, url_template):
    alice, bob = alice_and_bob["alice"], alice_and_bob["bob"]
    url = url_template.format(
        account=bob["account"].id,
        transaction=bob["transaction"].id,
        card=bob["card"].id,
        subscription=bob["subscription"].id,
    )

    response = client.get(url, headers=alice["headers"])

    assert response.status_code == 404


@pytest.mark.parametrize(
    "url_template",
    [
        "/accounts/{account}/transactions",
        "/transactions/{transaction}",
        "/cards/{card}",
        "/subscriptions/{subscription}",
    ],
)
def test_other_customer_and_missing_resource_look_the_same(client, alice_and_bob, url_template):
    """Même réponse pour « appartient à Bob » et « n'existe pas » : pas d'énumération."""
    alice, bob = alice_and_bob["alice"], alice_and_bob["bob"]
    bob_url = url_template.format(
        account=bob["account"].id,
        transaction=bob["transaction"].id,
        card=bob["card"].id,
        subscription=bob["subscription"].id,
    )
    missing_url = url_template.format(account=999999, transaction=999999, card=999999, subscription=999999)

    bob_response = client.get(bob_url, headers=alice["headers"])
    missing_response = client.get(missing_url, headers=alice["headers"])

    assert bob_response.status_code == missing_response.status_code == 404
    assert bob_response.json() == missing_response.json()


def test_card_transactions_do_not_leak_other_accounts(client, alice_and_bob, factory):
    """Une opération de Bob rattachée par erreur à la carte d'Alice n'apparaît pas."""
    alice, bob = alice_and_bob["alice"], alice_and_bob["bob"]
    factory.transaction(bob["account"], card_id=alice["card"].id)

    response = client.get(f"/cards/{alice['card'].id}/transactions", headers=alice["headers"])

    assert response.status_code == 200
    assert [tx["id"] for tx in response.json()] == [alice["transaction"].id]


def test_analytics_only_counts_own_expenses(client, alice_and_bob, factory):
    alice, bob = alice_and_bob["alice"], alice_and_bob["bob"]
    factory.transaction(bob["account"], amount="9999.00")
    today = alice["transaction"].transaction_date.date().isoformat()

    response = client.get(
        "/analytics/expenses/summary",
        params={"start_date": today, "end_date": today},
        headers=alice["headers"],
    )

    assert response.status_code == 200, response.text
    assert response.json()["total_expenses"] == "25.00"
    assert response.json()["transaction_count"] == 1


# ---------------- Données sensibles jamais renvoyées ----------------

def test_card_details_never_expose_the_full_card_number(client, alice_and_bob):
    alice = alice_and_bob["alice"]
    card = alice["card"]

    response = client.get(f"/cards/{card.id}", headers=alice["headers"])

    assert response.status_code == 200
    body = response.text
    assert card.card_number_test not in body
    assert card.card_token not in body
    assert "card_number" not in response.json()
    assert response.json()["last_four_digits"] == card.last_four_digits


def test_accounts_list_only_shows_a_masked_iban(client, alice_and_bob):
    alice = alice_and_bob["alice"]
    iban = alice["account"].iban

    response = client.get("/accounts", headers=alice["headers"])

    account = response.json()[0]
    assert iban not in response.text
    assert account["masked_iban"] == f"**** {iban[-4:]}"
    assert "customer_id" not in account


# ---------------- Les autres rôles n'ont pas de « mes comptes » ----------------

@pytest.mark.parametrize(
    "url",
    ["/accounts", "/cards", "/subscriptions", "/transactions/1", "/accounts/1/transactions"],
)
@pytest.mark.parametrize("role", ["advisor", "admin"])
def test_non_customers_cannot_use_customer_routes(client, factory, login, role, url):
    user = factory.advisor_user()[0] if role == "advisor" else factory.admin_user()

    response = client.get(url, headers=login(user))

    assert response.status_code == 403


@pytest.mark.parametrize(
    "url",
    ["/accounts", "/cards", "/subscriptions", "/transactions/1", "/accounts/1/transactions", "/disputes"],
)
def test_customer_routes_require_a_token(client, url):
    response = client.get(url)

    assert response.status_code == 401


def test_prepare_transfer_from_other_customer_account_is_refused(client, alice_and_bob, db):
    """Un virement depuis le compte de Bob est refusé et ne déplace aucun argent."""
    alice, bob = alice_and_bob["alice"], alice_and_bob["bob"]

    response = client.post(
        "/transfers",
        json={
            "source_account_id": bob["account"].id,
            "destination_account_id": alice["account"].id,
            "amount": "100.00",
        },
        headers={**alice["headers"], "Idempotency-Key": "steal-1"},
    )

    assert response.status_code == 404
    db.refresh(bob["account"])
    assert str(bob["account"].balance) == "1000.00"
