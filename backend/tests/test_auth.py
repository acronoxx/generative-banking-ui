"""Tests de la connexion (app/api/auth.py, app/services/auth.py) et du contrôle
du jeton sur une route protégée (/auth/me → get_current_user).

Tests d'intégration : ils appellent la vraie API sur la base PostgreSQL de test.
"""

import hashlib
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import func, select

from backend.models.audit_log import AuditLog  # noqa: F401  (tables complètes)
from backend.models.user_sessions import UserSession
from backend.models.users import User
from backend.tests.conftest import DEFAULT_PIN, login_email


def naive_utc_now():
    """La colonne app_pin_locked_until est stockée en UTC sans fuseau."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def post_login(client, user, pin):
    return client.post("/auth/login", json={"email": login_email(user), "pin": pin})


def session_count(db):
    return db.scalar(select(func.count()).select_from(UserSession))


# ---------------- Connexion réussie ----------------

def test_login_with_valid_credentials_returns_token(client, factory):
    user, _ = factory.customer_user()

    response = post_login(client, user, DEFAULT_PIN)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 3600
    assert len(body["access_token"]) >= 32


@pytest.mark.parametrize("role", ["customer", "advisor", "admin"])
def test_every_role_can_log_in(client, factory, role):
    if role == "customer":
        user, _ = factory.customer_user()
    elif role == "advisor":
        user, _ = factory.advisor_user()
    else:
        user = factory.admin_user()

    response = post_login(client, user, DEFAULT_PIN)

    assert response.status_code == 200


def test_token_is_stored_only_as_a_hash(client, factory, db):
    """Une fuite de la base ne doit pas donner de jetons utilisables."""
    user, _ = factory.customer_user()

    token = post_login(client, user, DEFAULT_PIN).json()["access_token"]

    stored = db.scalar(select(UserSession).where(UserSession.user_id == user.id))
    assert stored.token_hash != token
    assert stored.token_hash == hashlib.sha256(token.encode()).hexdigest()


def test_each_login_returns_a_new_token(client, factory):
    user, _ = factory.customer_user()

    first = post_login(client, user, DEFAULT_PIN).json()["access_token"]
    second = post_login(client, user, DEFAULT_PIN).json()["access_token"]

    assert first != second


def test_session_expires_after_one_hour(client, factory, db):
    user, _ = factory.customer_user()

    post_login(client, user, DEFAULT_PIN)

    stored = db.scalar(select(UserSession).where(UserSession.user_id == user.id))
    lifetime = stored.expires_at - stored.created_at
    assert lifetime == timedelta(minutes=60)


# ---------------- Connexion refusée ----------------

def test_login_with_wrong_password_is_refused(client, factory, db):
    user, _ = factory.customer_user()

    response = post_login(client, user, "000000")

    assert response.status_code == 401
    assert "access_token" not in response.json()
    assert session_count(db) == 0


def test_unknown_email_gets_the_same_error_as_a_wrong_pin(client, factory):
    """Le message ne doit pas révéler si l'email existe (énumération de comptes)."""
    user, _ = factory.customer_user()

    wrong_pin = post_login(client, user, "000000")
    unknown_email = client.post(
        "/auth/login", json={"email": "nobody@bank.test", "pin": DEFAULT_PIN}
    )

    assert unknown_email.status_code == wrong_pin.status_code == 401
    assert unknown_email.json() == wrong_pin.json()


def test_wrong_pin_increments_the_failure_counter(client, factory, db):
    user, _ = factory.customer_user()

    post_login(client, user, "000000")
    post_login(client, user, "111111")

    db.refresh(user)
    assert user.app_pin_failed_attempts == 2


@pytest.mark.parametrize("status", ["blocked", "closed", "suspended"])
def test_inactive_user_cannot_log_in(client, factory, status):
    user, _ = factory.customer_user(status=status)

    response = post_login(client, user, DEFAULT_PIN)

    assert response.status_code == 403


def test_login_request_without_pin_is_rejected(client):
    response = client.post("/auth/login", json={"email": "someone@bank.test"})

    assert response.status_code == 422


# ---------------- Verrouillage anti force brute ----------------

def test_user_locked_after_several_failures(client, factory, db):
    """Après 5 échecs, même le bon code est refusé pendant le verrouillage."""
    user, _ = factory.customer_user()

    for _ in range(5):
        assert post_login(client, user, "000000").status_code == 401

    response = post_login(client, user, DEFAULT_PIN)

    assert response.status_code == 429
    db.refresh(user)
    assert user.app_pin_locked_until is not None
    assert session_count(db) == 0


def test_lock_lasts_about_fifteen_minutes(client, factory, db):
    user, _ = factory.customer_user()

    for _ in range(5):
        post_login(client, user, "000000")

    db.refresh(user)
    remaining = user.app_pin_locked_until - naive_utc_now()
    assert timedelta(minutes=14) < remaining <= timedelta(minutes=15)


def test_four_failures_do_not_lock_the_account(client, factory):
    user, _ = factory.customer_user()

    for _ in range(4):
        post_login(client, user, "000000")

    assert post_login(client, user, DEFAULT_PIN).status_code == 200


def test_successful_login_resets_the_failure_counter(client, factory, db):
    user, _ = factory.customer_user()
    for _ in range(3):
        post_login(client, user, "000000")

    post_login(client, user, DEFAULT_PIN)

    db.refresh(user)
    assert user.app_pin_failed_attempts == 0


def test_login_works_again_once_the_lock_has_expired(client, factory, db):
    user, _ = factory.customer_user(
        app_pin_failed_attempts=5,
        app_pin_locked_until=naive_utc_now() - timedelta(minutes=1),
    )

    response = post_login(client, user, DEFAULT_PIN)

    assert response.status_code == 200
    db.refresh(user)
    assert user.app_pin_failed_attempts == 0
    assert user.app_pin_locked_until is None


# ---------------- Jeton sur une route protégée (/auth/me) ----------------

def test_me_returns_the_connected_user(client, factory, login):
    user, _ = factory.customer_user()

    response = client.get("/auth/me", headers=login(user))

    assert response.status_code == 200
    body = response.json()
    assert (body["id"], body["username"], body["role"]) == (user.id, user.username, "customer")
    assert body["customer"]["id"] == user.customer_id


def test_me_never_returns_the_pin_hash(client, factory, login):
    user, _ = factory.customer_user()

    response = client.get("/auth/me", headers=login(user))

    assert user.app_pin_hash not in response.text
    assert "pin" not in response.text.lower()


def test_me_without_token_is_refused(client):
    response = client.get("/auth/me")

    assert response.status_code == 401


@pytest.mark.parametrize(
    "header",
    ["Bearer not-a-real-token", "Bearer ", "Basic dXNlcjpwYXNz", "not-even-a-scheme"],
)
def test_me_with_invalid_token_is_refused(client, factory, header):
    factory.customer_user()

    response = client.get("/auth/me", headers={"Authorization": header})

    assert response.status_code == 401


def _session_of(db, user):
    return db.scalar(select(UserSession).where(UserSession.user_id == user.id))


def test_expired_token_is_refused(client, factory, login, db):
    user, _ = factory.customer_user()
    headers = login(user)
    session = _session_of(db, user)
    session.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()

    response = client.get("/auth/me", headers=headers)

    assert response.status_code == 401
    assert response.json()["detail"] == "Session expired"


def test_revoked_token_is_refused(client, factory, login, db):
    user, _ = factory.customer_user()
    headers = login(user)
    session = _session_of(db, user)
    session.revoked_at = datetime.now(timezone.utc)
    db.commit()

    response = client.get("/auth/me", headers=headers)

    assert response.status_code == 401
    assert response.json()["detail"] == "Session revoked"


def test_token_stops_working_when_user_is_deactivated(client, factory, login, db):
    user, _ = factory.customer_user()
    headers = login(user)
    db.get(User, user.id).status = "blocked"
    db.commit()

    response = client.get("/auth/me", headers=headers)

    assert response.status_code == 401


def test_token_of_one_user_never_returns_another_user(client, factory, login):
    alice, _ = factory.customer_user()
    bob, _ = factory.customer_user()

    me = client.get("/auth/me", headers=login(alice)).json()

    assert me["id"] == alice.id != bob.id


# ---------------- Déconnexion ----------------

def test_logout_revokes_token(client, factory, login):
    user, _ = factory.customer_user()
    headers = login(user)

    response = client.post("/auth/logout", headers=headers)

    assert response.status_code == 204
    assert client.get("/auth/me", headers=headers).status_code == 401


def test_logout_only_revokes_the_current_session(client, factory, login):
    """Se déconnecter sur le téléphone ne déconnecte pas l'ordinateur."""
    user, _ = factory.customer_user()
    phone = login(user)
    laptop = login(user)

    client.post("/auth/logout", headers=phone)

    assert client.get("/auth/me", headers=laptop).status_code == 200


def test_logout_does_not_affect_other_users(client, factory, login):
    alice, _ = factory.customer_user()
    bob, _ = factory.customer_user()
    bob_headers = login(bob)

    client.post("/auth/logout", headers=login(alice))

    assert client.get("/auth/me", headers=bob_headers).status_code == 200


def test_logout_twice_is_refused(client, factory, login):
    user, _ = factory.customer_user()
    headers = login(user)
    client.post("/auth/logout", headers=headers)

    assert client.post("/auth/logout", headers=headers).status_code == 401


def test_logout_without_token_is_refused(client):
    assert client.post("/auth/logout").status_code == 401


# ---------------- Changement du code PIN ----------------

def change_pin(client, headers, current, new):
    return client.post("/auth/me/pin", json={"current_pin": current, "new_pin": new}, headers=headers)


def test_pin_can_be_changed_with_the_current_pin(client, factory, login):
    user, _ = factory.customer_user()

    response = change_pin(client, login(user), DEFAULT_PIN, "654321")

    assert response.status_code == 200
    assert post_login(client, user, "654321").status_code == 200
    assert post_login(client, user, DEFAULT_PIN).status_code == 401


def test_pin_change_disconnects_every_session(client, factory, login):
    """Après un changement de code, un éventuel voleur de session est déconnecté."""
    user, _ = factory.customer_user()
    other_device = login(user)
    headers = login(user)

    change_pin(client, headers, DEFAULT_PIN, "654321")

    assert client.get("/auth/me", headers=other_device).status_code == 401
    assert client.get("/auth/me", headers=headers).status_code == 401


def test_pin_change_with_wrong_current_pin_is_refused(client, factory, login):
    user, _ = factory.customer_user()

    response = change_pin(client, login(user), "000000", "654321")

    assert response.status_code == 401
    assert post_login(client, user, DEFAULT_PIN).status_code == 200


def test_pin_change_route_cannot_be_used_to_guess_the_pin(client, factory, login, db):
    """Les mauvais codes comptent aussi ici : 5 essais verrouillent le compte."""
    user, _ = factory.customer_user()
    headers = login(user)

    for _ in range(5):
        change_pin(client, headers, "000000", "654321")

    db.refresh(user)
    assert user.app_pin_locked_until is not None


def test_new_pin_is_stored_hashed_with_a_new_salt(client, factory, login, db):
    user, _ = factory.customer_user()
    old_hash = user.app_pin_hash

    change_pin(client, login(user), DEFAULT_PIN, "654321")

    db.refresh(user)
    assert "654321" not in user.app_pin_hash
    assert user.app_pin_hash.split("$")[2] != old_hash.split("$")[2]


@pytest.mark.parametrize("new_pin", ["12345", "1234567", "abcdef", "12 456", ""])
def test_new_pin_must_be_six_digits(client, factory, login, new_pin):
    user, _ = factory.customer_user()

    response = change_pin(client, login(user), DEFAULT_PIN, new_pin)

    assert response.status_code == 422
    assert post_login(client, user, DEFAULT_PIN).status_code == 200


def test_only_customers_can_change_their_pin_here(client, factory, login):
    advisor, _ = factory.advisor_user()

    assert change_pin(client, login(advisor), DEFAULT_PIN, "654321").status_code == 403


# ---------------- Modification des coordonnées ----------------

def update_contact(client, headers, **fields):
    body = {"email": "nouveau@banque-demo.fr", "phone": "+33611111111", "address": "1 rue de Brest", **fields}
    return client.patch("/auth/me/contact", json=body, headers=headers)


def test_customer_can_update_their_contact_details(client, factory, login, db):
    user, customer = factory.customer_user()

    response = update_contact(client, login(user))

    assert response.status_code == 200
    db.refresh(customer)
    assert (customer.email, customer.address) == ("nouveau@banque-demo.fr", "1 rue de Brest")


def test_contact_email_cannot_take_another_customer_email(client, factory, login, db):
    """Sinon deux comptes partageraient le même identifiant de connexion."""
    user, customer = factory.customer_user()
    _, other = factory.customer_user()
    other.email = "deja.pris@banque-demo.fr"
    factory.db.commit()

    response = update_contact(client, login(user), email=other.email)

    assert response.status_code == 409
    db.refresh(customer)
    assert customer.email != other.email


@pytest.mark.parametrize(
    "fields",
    [{"email": "pas-un-email"}, {"phone": "   "}, {"address": "   "}, {"phone": "0" * 31}],
)
def test_invalid_contact_details_are_rejected(client, factory, login, db, fields):
    user, customer = factory.customer_user()
    email_before = customer.email

    response = update_contact(client, login(user), **fields)

    assert response.status_code == 422
    db.refresh(customer)
    assert customer.email == email_before


def test_only_customers_can_update_contact_details(client, factory, login):
    advisor, _ = factory.advisor_user()

    assert update_contact(client, login(advisor)).status_code == 403
