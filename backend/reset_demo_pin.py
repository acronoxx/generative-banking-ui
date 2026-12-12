import hashlib
import secrets

from sqlalchemy import update
from backend.database import SessionLocal
from backend.models.users import User


DEMO_PIN = "123456"


def make_pin_hash(pin: str) -> str:

    salt = secrets.token_hex(16)

    digest = hashlib.pbkdf2_hmac(
        "sha256",
        pin.encode(),
        salt.encode(),
        100_000,
    ).hex()

    return f"pbkdf2_sha256$100000${salt}${digest}"


def main():

    pin_hash = make_pin_hash(DEMO_PIN)

    with SessionLocal() as db:

        stmt = (
            update(User)
            .where(User.role == "customer")
            .values(
                app_pin_hash=pin_hash,
                app_pin_failed_attempts=0,
                app_pin_locked_until=None,
            )
        )

        result = db.execute(stmt)
        db.commit()

        print(f"Clients mis à jour : {result.rowcount}")
        print(f"Nouveau PIN : {DEMO_PIN}")
        print("Mise à jour terminée avec succès.")


if __name__ == "__main__":
    main()