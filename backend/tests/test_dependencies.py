"""Tests unitaires du contrôle de jeton (get_current_user dans app/dependencies.py).

Aucune base de données : la session SQLAlchemy est remplacée par un MagicMock,
l'équivalent Python d'un mock Mockito. On contrôle ce que « la base » renvoie.
"""

import hashlib
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from backend.app.dependencies import get_current_user

TOKEN = "un-jeton-de-test"


def bearer(token=TOKEN):
    return HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)


def make_session(expires_in=timedelta(hours=1), revoked_at=None, naive=False):
    expires_at = datetime.now(timezone.utc) + expires_in
    if naive:
        expires_at = expires_at.replace(tzinfo=None)
    return SimpleNamespace(
        user_id=7,
        token_hash=hashlib.sha256(TOKEN.encode()).hexdigest(),
        expires_at=expires_at,
        revoked_at=revoked_at,
    )


def make_db(session=None, user=None):
    """Fausse session SQLAlchemy : scalar() renvoie la session, get() l'utilisateur."""
    db = MagicMock()
    db.scalar.return_value = session
    db.get.return_value = user
    return db


def active_user():
    return SimpleNamespace(id=7, role="customer", status="active")


def assert_unauthorized(credentials, db, detail=None):
    with pytest.raises(HTTPException) as exc_info:
        get_current_user(credentials=credentials, db=db)

    assert exc_info.value.status_code == 401
    if detail is not None:
        assert exc_info.value.detail == detail


# ---------------- Jeton valide ----------------

def test_valid_token_returns_the_user():
    user = active_user()
    db = make_db(make_session(), user)

    assert get_current_user(credentials=bearer(), db=db) is user


def test_user_is_loaded_from_the_session_owner():
    db = make_db(make_session(), active_user())

    get_current_user(credentials=bearer(), db=db)

    model, user_id = db.get.call_args.args
    assert model.__name__ == "User"
    assert user_id == 7


def test_token_is_looked_up_by_its_hash_not_in_clear():
    db = make_db(make_session(), active_user())

    get_current_user(credentials=bearer(), db=db)

    query = str(db.scalar.call_args.args[0].compile(compile_kwargs={"literal_binds": True}))
    assert hashlib.sha256(TOKEN.encode()).hexdigest() in query
    assert TOKEN not in query


def test_naive_expiry_date_from_postgres_is_handled():
    """PostgreSQL peut renvoyer une date sans fuseau : elle est lue comme UTC."""
    db = make_db(make_session(naive=True), active_user())

    assert get_current_user(credentials=bearer(), db=db).id == 7


# ---------------- Jetons refusés ----------------

def test_missing_token_is_refused_without_querying_the_database():
    db = make_db()

    with pytest.raises(HTTPException) as exc_info:
        get_current_user(credentials=None, db=db)

    assert exc_info.value.status_code == 401
    assert exc_info.value.headers == {"WWW-Authenticate": "Bearer"}
    db.scalar.assert_not_called()


def test_unknown_token_is_refused():
    assert_unauthorized(bearer(), make_db(session=None), "Invalid token")


def test_revoked_token_is_refused():
    session = make_session(revoked_at=datetime.now(timezone.utc))

    assert_unauthorized(bearer(), make_db(session, active_user()), "Session revoked")


def test_expired_token_is_refused():
    session = make_session(expires_in=timedelta(seconds=-1))

    assert_unauthorized(bearer(), make_db(session, active_user()), "Session expired")


def test_token_expiring_exactly_now_is_refused():
    session = make_session(expires_in=timedelta(0))

    assert_unauthorized(bearer(), make_db(session, active_user()), "Session expired")


def test_revocation_is_checked_even_if_not_expired():
    session = make_session(expires_in=timedelta(days=1), revoked_at=datetime.now(timezone.utc))

    assert_unauthorized(bearer(), make_db(session, active_user()), "Session revoked")


def test_deleted_user_is_refused():
    assert_unauthorized(bearer(), make_db(make_session(), user=None), "User unavailable")


@pytest.mark.parametrize("status", ["blocked", "closed", "pending", ""])
def test_inactive_user_is_refused(status):
    user = SimpleNamespace(id=7, role="customer", status=status)

    assert_unauthorized(bearer(), make_db(make_session(), user), "User unavailable")
