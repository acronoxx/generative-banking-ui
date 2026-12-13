"""Configuration partagée des tests du backend.

Deux familles de tests :

* les tests unitaires (schémas, rôles, jetons…) n'ont besoin d'aucune base de données ;
* les tests d'intégration (fixture ``client`` ou ``db``) appellent la vraie API FastAPI
  sur une base PostgreSQL **de test**, vidée avant chaque test.

Sécurité : les tests d'intégration effacent toutes les données de la base qu'ils utilisent.
Ils ne tournent donc QUE sur une base locale dont le nom finit par ``_test``. La base de
l'équipe (Supabase) n'est jamais touchée. Si aucune base de test n'est joignable, ces
tests sont simplement ignorés (« skipped ») et les tests unitaires tournent quand même.

Variables d'environnement facultatives (sinon, valeurs du fichier .env) :
    TEST_DB_HOST, TEST_DB_PORT, TEST_DB_USER, TEST_DB_PASSWORD, TEST_DB_NAME
"""

import hashlib
import os
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from itertools import count

import pytest
from dotenv import load_dotenv

# ---------------------------------------------------------------------------
# 1. Pointer le backend vers la base de test AVANT d'importer backend.database
# ---------------------------------------------------------------------------

load_dotenv()  # lit .env sans écraser les variables déjà définies

for name in ("HOST", "PORT", "USER", "PASSWORD"):
    if os.getenv(f"TEST_DB_{name}"):
        os.environ[f"DB_{name}"] = os.environ[f"TEST_DB_{name}"]

os.environ["DB_NAME"] = os.getenv("TEST_DB_NAME", "generative_banking_ui_test")
os.environ.setdefault("DB_PASSWORD", "test")  # database.py l'exige dès l'import

TEST_DB_NAME = os.environ["DB_NAME"]
TEST_DB_HOST = os.getenv("DB_HOST", "localhost")
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}


# ---------------------------------------------------------------------------
# 2. Préparation de la base de test (une fois pour toute la session pytest)
# ---------------------------------------------------------------------------

def _database_problem():
    """Renvoie la raison pour laquelle la base de test est inutilisable, ou None."""
    if not TEST_DB_NAME.endswith("_test"):
        return f"le nom de la base de test doit finir par '_test' (reçu : {TEST_DB_NAME})"
    if TEST_DB_HOST not in LOCAL_HOSTS:
        return f"la base de test doit être locale (DB_HOST={TEST_DB_HOST})"

    from sqlalchemy import create_engine, text
    from sqlalchemy.engine import make_url

    from backend.database import DATABASE_URL

    admin_url = make_url(DATABASE_URL).set(database="postgres")
    try:
        admin = create_engine(admin_url, isolation_level="AUTOCOMMIT")
        with admin.connect() as conn:
            exists = conn.scalar(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": TEST_DB_NAME},
            )
            if not exists:
                conn.execute(text(f'CREATE DATABASE "{TEST_DB_NAME}"'))
        admin.dispose()
    except Exception as error:  # serveur absent, mauvais mot de passe…
        return f"PostgreSQL injoignable ({type(error).__name__})"
    return None


@pytest.fixture(scope="session")
def database():
    """Crée les tables dans la base de test, ou ignore le test si elle est absente."""
    problem = _database_problem()
    if problem:
        pytest.skip(f"Tests d'intégration ignorés : {problem}")

    import backend.models  # noqa: F401  (enregistre toutes les tables)
    from backend.database import engine
    from backend.models.base import Base

    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def db(database):
    """Session SQLAlchemy sur une base vide au début de chaque test."""
    from sqlalchemy import text

    from backend.database import SessionLocal
    from backend.models.base import Base

    tables = ", ".join(f'"{table.name}"' for table in Base.metadata.sorted_tables)
    with database.begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))

    session = SessionLocal()
    yield session
    session.close()


@pytest.fixture(scope="session")
def _app_client(database):
    """L'application démarre UNE seule fois pour toute la session de tests :
    le serveur MCP lancé au démarrage ne peut pas être relancé."""
    from fastapi.testclient import TestClient

    from backend.app.main import app

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def client(db, _app_client):
    """Client HTTP qui appelle la vraie application FastAPI (base vidée avant chaque test)."""
    _app_client.cookies.clear()
    return _app_client


@pytest.fixture
def lenient_client(db):
    """Client qui renvoie les erreurs 500 au lieu de lever l'exception
    (pour vérifier le code HTTP reçu en cas de plantage du serveur)."""
    from fastapi.testclient import TestClient

    from backend.app.main import app

    return TestClient(app, raise_server_exceptions=False)


# ---------------------------------------------------------------------------
# 3. Fabrique de données de test
# ---------------------------------------------------------------------------

DEFAULT_PIN = "123456"
_sequence = count(1)


def make_pin_hash(pin, salt="testsalt", iterations=1_000):
    """Même format que la base réelle : algorithme$itérations$sel$empreinte."""
    digest = hashlib.pbkdf2_hmac("sha256", pin.encode(), salt.encode(), iterations).hex()
    return f"pbkdf2_sha256${iterations}${salt}${digest}"


class Factory:
    """Crée des objets valides en base ; chaque argument peut être surchargé."""

    def __init__(self, session):
        self.db = session

    def _save(self, obj):
        self.db.add(obj)
        self.db.commit()
        self.db.refresh(obj)
        return obj

    def advisor(self, **fields):
        from backend.models.advisors import Advisor

        n = next(_sequence)
        values = dict(
            name=f"Conseiller {n}",
            email=f"advisor{n}@bank.test",
            phone=f"+33100000{n:03d}",
            specialisation=None,
            status="active",
        )
        values.update(fields)
        return self._save(Advisor(**values))

    def customer(self, **fields):
        from backend.models.customers import Customer

        n = next(_sequence)
        values = dict(
            first_name="Client",
            last_name=f"Numero{n}",
            email=f"customer{n}@bank.test",
            phone=f"+33600000{n:03d}",
            country="France",
            status="active",
            advisor_id=None,
        )
        values.update(fields)
        return self._save(Customer(**values))

    def user(self, role="customer", pin=DEFAULT_PIN, **fields):
        from backend.models.users import User

        n = next(_sequence)
        values = dict(
            username=f"user{n}",
            app_pin_hash=make_pin_hash(pin),
            app_pin_failed_attempts=0,
            app_pin_locked_until=None,
            role=role,
            status="active",
            created_at=date.today(),
        )
        values.update(fields)
        return self._save(User(**values))

    def customer_user(self, advisor=None, **user_fields):
        """Un client + son utilisateur ; l'email de connexion est celui du client."""
        customer = self.customer(advisor_id=advisor.id if advisor else None)
        user = self.user(role="customer", customer_id=customer.id, **user_fields)
        return user, customer

    def advisor_user(self, **user_fields):
        advisor = self.advisor()
        user = self.user(role="advisor", advisor_id=advisor.id, **user_fields)
        return user, advisor

    def admin_user(self, **user_fields):
        n = next(_sequence)
        return self.user(role="admin", username=f"admin{n}@bank.test", **user_fields)

    def account(self, customer, balance="1000.00", **fields):
        from backend.models.accounts import Account

        n = next(_sequence)
        values = dict(
            customer_id=customer.id,
            iban=f"FR76{n:023d}",
            account_type="checking",
            currency="EUR",
            balance=Decimal(balance),
            status="active",
            opened_at=datetime.now(timezone.utc),
        )
        values.update(fields)
        return self._save(Account(**values))

    def product(self, **fields):
        from backend.models.banking_products import BankingProduct

        n = next(_sequence)
        values = dict(
            name=f"Produit {n}",
            description=None,
            product_type="card",
            monthly_fee=Decimal("2.00"),
            status="active",
        )
        values.update(fields)
        return self._save(BankingProduct(**values))

    def subscription(self, customer, product, **fields):
        from backend.models.subscriptions import Subscription

        values = dict(
            customer_id=customer.id,
            product_id=product.id,
            status="active",
            start_date=date.today(),
            end_date=None,
        )
        values.update(fields)
        return self._save(Subscription(**values))

    def card(self, account, **fields):
        from backend.models.cards import Card

        n = next(_sequence)
        today = date.today()
        values = dict(
            account_id=account.id,
            subscription_id=None,
            card_token=f"tok_{n}",
            card_number_test=f"4970{n:012d}",
            last_four_digits=f"{n % 10_000:04d}",
            expiry_month=12,
            expiry_year=today.year + 3,
            card_type="visa",
            physical_type="physical",
            daily_payment_limit=Decimal("500.00"),
            monthly_payment_limit=Decimal("2000.00"),
            daily_withdrawal_limit=Decimal("300.00"),
            currency="EUR",
            status="active",
            valid_from=today,
            expires_at=today + timedelta(days=3 * 365),
            created_at=datetime.now(timezone.utc),
        )
        values.update(fields)
        return self._save(Card(**values))

    def transaction(self, account, type="card_payment", amount="25.00", **fields):
        from backend.models.transactions import BankTransaction

        n = next(_sequence)
        now = datetime.now(timezone.utc)
        values = dict(
            account_id=account.id,
            type=type,
            amount=Decimal(amount),
            currency="EUR",
            description=f"Opération {n}",
            merchant="Commerçant test",
            reference=f"TX-{n}",
            transaction_date=now,
            booked_at=now,
            status="completed",
            category_id=None,
            card_id=None,
        )
        values.update(fields)
        return self._save(BankTransaction(**values))


@pytest.fixture
def factory(db):
    return Factory(db)


def login_email(user):
    """Identifiant de connexion : email du client ou du conseiller, username de l'admin."""
    if user.customer is not None:
        return user.customer.email
    if user.advisor is not None:
        return user.advisor.email
    return user.username


@pytest.fixture
def login(client):
    """Connecte un utilisateur et renvoie l'en-tête Authorization à envoyer."""

    def _login(user, pin=DEFAULT_PIN):
        response = client.post(
            "/auth/login", json={"email": login_email(user), "pin": pin}
        )
        assert response.status_code == 200, response.text
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    return _login
