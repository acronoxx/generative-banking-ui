from sqlalchemy import select, or_
from sqlalchemy.orm import Session
import hashlib
import hmac
from fastapi import HTTPException,status
from datetime import datetime, timezone, timedelta
from backend.models.users import User
from backend.models.customers import Customer
from backend.models.advisors import Advisor
from pydantic import EmailStr
import secrets
from backend.models.user_sessions import UserSession
def get_user_by_email(db: Session, email: str) -> User | None:
    stmt = (
        select(User)
        .outerjoin(Customer, User.customer_id == Customer.id)
        .outerjoin(Advisor, User.advisor_id == Advisor.id)
        .where(
            or_(
                Customer.email == email,
                Advisor.email == email,
                (
                    (User.role == "admin")
                    & (User.username == email)
                )
            )
        )
    )

    users = db.scalars(stmt).all()

    if len(users) != 1:
        return None

    return users[0]

def verify_user_pin(user:User,pin:str)->bool:
    user_hash=user.app_pin_hash
    list_of_parameters=user_hash.split("$")
    digest = hashlib.pbkdf2_hmac(
            "sha256",
            pin.encode(),
            list_of_parameters[2].encode(),
            int(list_of_parameters[1]),
        ).hex()
    return(hmac.compare_digest(list_of_parameters[3],digest))

def authenticate_user(db: Session, email: str, pin: str):
    user = get_user_by_email(db, email)
    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid credentials"
        )

    else:
        # UTC naïf, compatible avec notre colonne DateTime sans timezone
        now = datetime.now(timezone.utc).replace(tzinfo=None)

        # Vérification du statut
        if user.status != "active":
            raise HTTPException(
                status_code=403,
                detail="Account unavailable"
            )

        # Réinitialisation après expiration du verrouillage
        if user.app_pin_locked_until is not None and user.app_pin_locked_until <= now:
            user.app_pin_locked_until = None
            user.app_pin_failed_attempts = 0

        # Vérification du verrouillage actuel
        if user.app_pin_locked_until is not None and user.app_pin_locked_until > now:
            raise HTTPException(
                status_code=429,
                detail="Too many login attempts"
            )

        if not verify_user_pin(user, pin):
            user.app_pin_failed_attempts += 1

            # Verrouillage dès la cinquième tentative incorrecte
            if user.app_pin_failed_attempts >= 5:
                user.app_pin_locked_until = now + timedelta(minutes=15)

            db.commit()

            raise HTTPException(
                status_code=401,
                detail="Invalid credentials"
            )

        else:
            # Connexion réussie
            user.app_pin_failed_attempts = 0
            user.app_pin_locked_until = None

            db.commit()

            return user

def create_user_session(db: Session, user: User) -> str:
    token=secrets.token_urlsafe(32)
    token_hash= hashlib.sha256(token.encode()).hexdigest()
    now = datetime.now(timezone.utc)
    after=now + timedelta(minutes=60)
    session=UserSession(user_id=user.id,token_hash=token_hash,created_at=now,expires_at=after,revoked_at=None)
    db.add(session)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    return(token)
