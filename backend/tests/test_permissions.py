"""Tests des contrôles de rôle (backend/app/security/permissions.py).

Les fonctions require_* sont appelées directement, sans FastAPI ni base de données :
le Depends(...) ne sert que lorsque FastAPI les appelle lui-même.
"""

from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from backend.app.security.permissions import (
    require_admin,
    require_advisor,
    require_customer,
    require_roles,
)


def make_user(role):
    """Faux utilisateur : les contrôles ne lisent que l'attribut role."""
    return SimpleNamespace(id=1, role=role)


def assert_forbidden(checker, user):
    with pytest.raises(HTTPException) as exc_info:
        checker(current_user=user)

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail == "Insufficient permissions"


# ---------------- Accès autorisés ----------------

@pytest.mark.parametrize(
    "checker, role",
    [
        (require_customer, "customer"),
        (require_advisor, "advisor"),
        (require_admin, "admin"),
    ],
)
def test_each_role_is_accepted_by_its_own_check(checker, role):
    user = make_user(role)

    # Le contrôle renvoie l'utilisateur lui-même, pas une copie.
    assert checker(current_user=user) is user


# ---------------- Accès refusés ----------------

@pytest.mark.parametrize(
    "checker, role",
    [
        (require_customer, "advisor"),
        (require_customer, "admin"),
        (require_advisor, "customer"),
        (require_advisor, "admin"),
        (require_admin, "customer"),
        (require_admin, "advisor"),
    ],
)
def test_other_roles_are_refused_with_403(checker, role):
    assert_forbidden(checker, make_user(role))


@pytest.mark.parametrize("role", ["", "superuser", None])
def test_unknown_or_missing_role_is_refused(role):
    assert_forbidden(require_customer, make_user(role))


def test_role_check_is_case_sensitive():
    # "Customer" n'est pas "customer" : aucun rôle n'est accepté par approximation.
    assert_forbidden(require_customer, make_user("Customer"))


# ---------------- Plusieurs rôles autorisés ----------------

@pytest.mark.parametrize("role", ["advisor", "admin"])
def test_require_roles_accepts_every_listed_role(role):
    checker = require_roles("advisor", "admin")
    user = make_user(role)

    assert checker(current_user=user) is user


def test_require_roles_refuses_a_role_not_listed():
    checker = require_roles("advisor", "admin")

    assert_forbidden(checker, make_user("customer"))


def test_require_roles_with_no_role_refuses_everyone():
    checker = require_roles()

    for role in ["customer", "advisor", "admin"]:
        assert_forbidden(checker, make_user(role))
