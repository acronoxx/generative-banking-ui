from pydantic import Field , BaseModel , field_validator

class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    pin:str

class LoginResponse(BaseModel):
    access_token:str
    token_type:str="bearer"
    expires_in:int=3600