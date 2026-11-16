"""Login and logout, called directly by the page.

To be decided: the login mode (username and password, or sample profiles).
These routes are written for a username, a password and a session token.
"""


from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.schemas.auth import DemoLoginIn, DemoProfileOut, LoginIn, LoginOut
from app.services.auth import authenticate_user, create_session, list_demo_customers, login_demo_customer

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginOut)
def login(
    credentials: LoginIn,
    db: Session = Depends(get_db)
) -> LoginOut:

    user = authenticate_user(
        db,
        credentials.username,
        credentials.password
    )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials or account unavailable"
        )

    token = create_session(db, user)

    return LoginOut(token=token)


@router.get("/demo-profiles", response_model=list[DemoProfileOut])
def demo_profiles(db: Session = Depends(get_db)) -> list[DemoProfileOut]:
    """Sample customers the page offers on its login screen (no PIN is known for them)."""
    return [
        DemoProfileOut(user_id=user.id, first_name=customer.first_name, last_name=customer.last_name, city=customer.city)
        for user, customer in list_demo_customers(db)
    ]


@router.post("/demo-login", response_model=LoginOut)
def demo_login(choice: DemoLoginIn, db: Session = Depends(get_db)) -> LoginOut:
    """Open a session for the chosen sample customer (demo mode, no PIN asked)."""
    user = login_demo_customer(db, choice.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profil introuvable ou inactif.")
    return LoginOut(token=create_session(db, user))
