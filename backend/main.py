import os
from pathlib import Path
from dotenv import load_dotenv

# Load the project-root .env before importing modules that read environment variables.
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from .database import Base, engine, get_db, SessionLocal
from .dependencies import get_current_user, require_roles
from .models import User, Transaction
from .schemas import LoginRequest, TokenResponse, UserCreate, UserOut, UserUpdate, TransactionOut
from .security import create_access_token, hash_password, verify_password
from .seed import seed_admin

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_admin(db)
    yield

app = FastAPI(
    title="STM32 RFID Maintenance API",
    version="1.0.0",
    description="Authentication and maintenance dashboard API.",
    lifespan=lifespan,
)

origins = [x.strip() for x in os.getenv(
    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
).split(",") if x.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health():
    return {"status": "healthy", "service": "stm32-rfid-api", "source": "simulation"}

@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == payload.username))
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password.")
    user.last_login = datetime.now(timezone.utc)
    db.commit()
    return TokenResponse(access_token=create_access_token(user.id, user.role))

@app.get("/api/auth/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user

@app.get("/api/dashboard/summary")
def dashboard_summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    total_users = db.scalar(select(func.count(User.id))) or 0
    total_transactions = db.scalar(select(func.count(Transaction.id))) or 0
    # Inventory and cabinet telemetry are intentionally marked as demo values
    # until the STM32 gateway and validated event logic are connected.
    return {
        "source": "simulation",
        "total_tools": 24,
        "available_tools": 21,
        "checked_out_tools": 2,
        "attention_count": 1,
        "cabinet": {
            "door_status": "Closed",
            "controller_status": "Simulation",
            "rfid_status": "Simulation",
            "last_activity": "Awaiting hardware events",
        },
        "total_users": total_users,
        "total_transactions": total_transactions,
        "viewer_role": user.role,
    }

@app.get("/api/transactions", response_model=list[TransactionOut])
def list_transactions(
    limit: int = 50,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    limit = max(1, min(limit, 200))
    rows = db.scalars(select(Transaction).order_by(Transaction.occurred_at.desc()).limit(limit)).all()
    return rows

@app.get("/api/users", response_model=list[UserOut])
def list_users(
    user: User = Depends(require_roles("admin", "supervisor")),
    db: Session = Depends(get_db),
):
    return db.scalars(select(User).order_by(User.full_name)).all()

@app.post("/api/users", response_model=UserOut, status_code=201)
def create_user(
    payload: UserCreate,
    current: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if db.scalar(select(User).where(User.username == payload.username)):
        raise HTTPException(status_code=409, detail="Username already exists.")
    if db.scalar(select(User).where(User.employee_id == payload.employee_id)):
        raise HTTPException(status_code=409, detail="Employee ID already exists.")
    user = User(
        username=payload.username,
        full_name=payload.full_name,
        employee_id=payload.employee_id,
        role=payload.role,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@app.patch("/api/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    current: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found.")
    changes = payload.model_dump(exclude_unset=True)
    if user.id == current.id and changes.get("is_active") is False:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account.")
    for key, value in changes.items():
        if key == "password":
            user.password_hash = hash_password(value)
        else:
            setattr(user, key, value)
    db.commit()
    db.refresh(user)
    return user
