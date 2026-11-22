from fastapi import APIRouter,Depends
from backend.app.schemas.auth import LoginResponse,LoginRequest
from backend.app.dependencies import *
from sqlalchemy.orm import Session
from backend.app.services.auth import *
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
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "username": current_user.username,
        "role": current_user.role
    }