from backend.database import SessionLocal
from typing import Generator
from sqlalchemy.orm import Session

import hashlib
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select

from backend.models.users import User
from backend.models.user_sessions import UserSession

def get_db()-> Generator[Session, None, None]:
    db=SessionLocal()
    try:
        yield db
    finally:
        db.close()
security = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: Session = Depends(get_db)
) -> User:

    # 1. Vérifier la présence du Bearer token
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # 2. Calculer le hash du token reçu
    token = credentials.credentials
    token_hash = hashlib.sha256(token.encode()).hexdigest()

    # 3. Rechercher la session dans PostgreSQL
    stmt = select(UserSession).where(
        UserSession.token_hash == token_hash
    )

    session = db.scalar(stmt)

    if session is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid token"
        )

    # 4. Vérifier que la session n'est pas révoquée
    if session.revoked_at is not None:
        raise HTTPException(
            status_code=401,
            detail="Session revoked"
        )

    # 5. Vérifier que la session n'est pas expirée
    now = datetime.now(timezone.utc)

    # PostgreSQL peut retourner un datetime sans timezone
    expires_at = session.expires_at

    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at <= now:
        raise HTTPException(
            status_code=401,
            detail="Session expired"
        )

    # 6. Récupérer l'utilisateur associé
    user = db.get(User, session.user_id)

    if user is None or user.status != "active":
        raise HTTPException(
            status_code=401,
            detail="User unavailable"
        )

    return user
