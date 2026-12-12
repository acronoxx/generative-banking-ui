from fastapi import APIRouter,Depends
from backend.app.schemas.auth import LoginResponse,LoginRequest
from backend.app.dependencies import *
from sqlalchemy.orm import Session
from backend.app.services.auth import *
from datetime import datetime, timezone
from fastapi import Response
from fastapi.security import HTTPAuthorizationCredentials
from backend.models.user_sessions import UserSession
from sqlalchemy import update
import hashlib
from backend.models.customers import Customer

router=APIRouter(prefix="/auth",tags=["authentification"])

@router.get("/ping")
def ping():
    return({"message":"le module fonctionne"})

@router.post("/login",response_model=LoginResponse)
def login(request:LoginRequest,db:Session=Depends(get_db)):
    user=authenticate_user(db,email=request.email,pin=request.pin)
    token=create_user_session(db,user)
    return({"access_token":token,"token_type":"bearer","expires_in":3600})

@router.get("/me")
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    result = {
        "id": current_user.id,
        "username": current_user.username,
        "role": current_user.role
    }

    if current_user.role == "customer":
        customer = db.get(Customer, current_user.customer_id)

        if customer is None:
            raise HTTPException(
                status_code=404,
                detail="Customer not found"
            )

        advisor = customer.advisor

        result["customer"] = {
            "id": customer.id,
            "first_name": customer.first_name,
            "last_name": customer.last_name,
            "email": customer.email,
            "phone": customer.phone,
            "date_of_birth": customer.date_of_birth,
            "address": customer.address,
            "city": customer.city,
            "postal_code": customer.postal_code,
            "country": customer.country,
            "status": customer.status,
            "advisor": {
                "id": advisor.id,
                "name": advisor.name,
                "email": advisor.email,
                "phone": advisor.phone,
                "specialisation": advisor.specialisation,
                "status": advisor.status
            } if advisor else None
        }

    return result
@router.post("/logout", status_code=204)
def logout(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    token_hash = hashlib.sha256(
        credentials.credentials.encode()
    ).hexdigest()

    stmt = (
        update(UserSession)
        .where(
            UserSession.token_hash == token_hash,
            UserSession.user_id == current_user.id,
            UserSession.revoked_at.is_(None),
        )
        .values(revoked_at=datetime.now(timezone.utc))
    )

    db.execute(stmt)
    db.commit()

    return Response(status_code=204)
from pydantic import BaseModel, Field, EmailStr
from sqlalchemy.exc import IntegrityError

class ContactUpdate(BaseModel):
    email: EmailStr
    phone: str = Field(min_length=1, max_length=30)
    address: str = Field(min_length=1, max_length=255)

@router.patch('/me/contact')
def update_contact(body: ContactUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role != 'customer':
        raise HTTPException(403, 'Customer required')
    customer = db.get(Customer, current_user.customer_id)
    if customer is None:
        raise HTTPException(404, 'Customer not found')
    if not body.phone.strip() or not body.address.strip():
        raise HTTPException(422, 'Contact fields required')
    if str(body.email) != customer.email and get_user_by_email(db, str(body.email)) is not None:
        raise HTTPException(409, 'Email already used')
    customer.email = str(body.email)
    customer.phone = body.phone.strip()
    customer.address = body.address.strip()
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, 'Email already used')
    return {'status': 'updated'}

class PinUpdate(BaseModel):
    current_pin: str = Field(pattern=r'^[0-9]{6}$')
    new_pin: str = Field(pattern=r'^[0-9]{6}$')

@router.post('/me/pin')
def update_pin(body: PinUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role != 'customer':
        raise HTTPException(403, 'Customer required')
    customer = db.get(Customer, current_user.customer_id)
    if customer is None:
        raise HTTPException(404, 'Customer not found')
    user = authenticate_user(db, customer.email, body.current_pin)
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac('sha256', body.new_pin.encode(), salt.encode(), 100000).hex()
    user.app_pin_hash = f'pbkdf2_sha256$100000${salt}${digest}'
    db.execute(update(UserSession).where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None)).values(revoked_at=datetime.now(timezone.utc)))
    db.commit()
    return {'status': 'updated'}
