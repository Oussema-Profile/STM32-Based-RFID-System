from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=60)
    password: str = Field(min_length=1, max_length=200)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    full_name: str
    employee_id: str
    role: str
    is_active: bool
    created_at: datetime
    last_login: datetime | None


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=60, pattern=r"^[a-zA-Z0-9._-]+$")
    password: str = Field(min_length=12, max_length=200)
    full_name: str = Field(min_length=2, max_length=120)
    employee_id: str = Field(min_length=1, max_length=60)
    role: str = Field(pattern=r"^(admin|supervisor|operator)$")


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    role: str | None = Field(default=None, pattern=r"^(admin|supervisor|operator)$")
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=12, max_length=200)


class TransactionOut(BaseModel):
    id: int
    transaction_code: str
    operator_name: str
    tool_name: str
    tool_tag: str
    action: str
    occurred_at: datetime
class ActiveCheckoutOut(BaseModel):
    transaction_id: int
    tool_name: str
    tool_reference: str
    employee_name: str
    purpose: str
    checkout_time: datetime
    expected_return_time: datetime | None