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
from .schemas import (
    LoginRequest,
    TokenResponse,
    UserCreate,
    UserOut,
    UserUpdate,
    TransactionOut,
    ActiveCheckoutOut,
)
from .security import create_access_token, hash_password, verify_password
from .seed import seed_admin
from .operational_db import get_operational_db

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
def dashboard_summary(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    operational_db=Depends(get_operational_db),
):
    total_users = db.scalar(select(func.count(User.id))) or 0
    dashboard_transactions = db.scalar(
        select(func.count(Transaction.id))
    ) or 0

    status_rows = operational_db.execute("""
        SELECT status, COUNT(*) AS total
        FROM tools
        GROUP BY status
    """).fetchall()

    status_counts = {
        row["status"]: row["total"]
        for row in status_rows
    }

    total_tools = sum(status_counts.values())
    available_tools = status_counts.get("AVAILABLE", 0)
    checked_out_tools = status_counts.get("CHECKED_OUT", 0)

    attention_count = operational_db.execute("""
        SELECT COUNT(*)
        FROM alerts
        WHERE resolved_at IS NULL
    """).fetchone()[0]

    active_transactions = operational_db.execute("""
        SELECT COUNT(*)
        FROM tool_transactions
        WHERE return_time IS NULL
    """).fetchone()[0]

    return {
        "source": "stm32_operational_database",
        "total_tools": total_tools,
        "available_tools": available_tools,
        "checked_out_tools": checked_out_tools,
        "attention_count": attention_count,
        "active_transactions": active_transactions,
        "cabinet": {
            "door_status": "Not monitored",
            "controller_status": "Not monitored",
            "rfid_status": "Hardware installed; live telemetry unavailable",
            "last_activity": "Live hardware telemetry not configured",
        },
        "total_users": total_users,
        "total_transactions": dashboard_transactions,
        "viewer_role": user.role,
    }

@app.get("/api/tools")
def list_operational_tools(
    user: User = Depends(get_current_user),
    db=Depends(get_operational_db),
):
    rows = db.execute("""
        SELECT
            tool_id,
            tool_reference,
            tool_name,
            status,
            accumulated_work_hours,
            hours_since_maintenance,
            maintenance_interval_hours,
            last_maintenance_date
        FROM tools
        ORDER BY tool_id
    """).fetchall()

    return [dict(row) for row in rows]

@app.get("/api/transactions", response_model=list[TransactionOut])
def list_transactions(
    limit: int = 50,
    user: User = Depends(get_current_user),
    operational_db=Depends(get_operational_db),
):
    limit = max(1, min(limit, 200))

    rows = operational_db.execute("""
        SELECT
            t.transaction_id,
            t.purpose,
            t.checkout_time,
            t.return_time,
            t.collected_by,
            t.assigned_to,
            tool.tool_name,
            tool.tool_reference,
            collector.full_name AS collector_name,
            assignee.full_name AS assignee_name
        FROM tool_transactions AS t
        JOIN tools AS tool
            ON tool.tool_id = t.tool_id
        LEFT JOIN users AS collector
            ON collector.user_id = t.collected_by
        LEFT JOIN users AS assignee
            ON assignee.user_id = t.assigned_to
        ORDER BY COALESCE(t.return_time, t.checkout_time) DESC
        LIMIT 200
    """).fetchall()

    events = []

    for row in rows:
        collector = row["collector_name"] or "Unknown employee"
        assignee = row["assignee_name"] or collector

        operator_name = (
            assignee
            if collector == assignee
            else f"{collector} -> {assignee}"
        )

        purpose = row["purpose"] or "UNKNOWN"
        transaction_id = row["transaction_id"]

        if row["checkout_time"]:
            events.append({
                "id": transaction_id * 2,
                "transaction_code": f"STM32-{transaction_id}-OUT",
                "operator_name": operator_name,
                "tool_name": row["tool_name"],
                "tool_tag": row["tool_reference"],
                "action": f"CHECKOUT - {purpose}",
                "occurred_at": row["checkout_time"],
            })

        if row["return_time"]:
            events.append({
                "id": transaction_id * 2 + 1,
                "transaction_code": f"STM32-{transaction_id}-IN",
                "operator_name": operator_name,
                "tool_name": row["tool_name"],
                "tool_tag": row["tool_reference"],
                "action": f"RETURN - {purpose}",
                "occurred_at": row["return_time"],
            })

    events.sort(
        key=lambda event: event["occurred_at"],
        reverse=True,
    )

    return events[:limit]
@app.get("/api/active-checkouts", response_model=list[ActiveCheckoutOut])
def list_active_checkouts(
    user: User = Depends(get_current_user),
    operational_db=Depends(get_operational_db),
):
    rows = operational_db.execute("""
        SELECT
            t.transaction_id,
            t.purpose,
            t.checkout_time,
            t.expected_return_time,
            tool.tool_name,
            tool.tool_reference,
            assignee.full_name AS employee_name
        FROM tool_transactions AS t
        JOIN tools AS tool
            ON tool.tool_id = t.tool_id
        LEFT JOIN users AS assignee
            ON assignee.user_id = t.assigned_to
        WHERE t.return_time IS NULL
        ORDER BY t.checkout_time DESC
    """).fetchall()

    return [
        {
            "transaction_id": row["transaction_id"],
            "tool_name": row["tool_name"],
            "tool_reference": row["tool_reference"],
            "employee_name": row["employee_name"] or "Unknown employee",
            "purpose": row["purpose"] or "UNKNOWN",
            "checkout_time": row["checkout_time"],
            "expected_return_time": row["expected_return_time"],
        }
        for row in rows
    ]
@app.get("/api/alerts")
def list_operational_alerts(
    limit: int = 100,
    user: User = Depends(get_current_user),
    operational_db=Depends(get_operational_db),
):
    limit = max(1, min(limit, 200))

    rows = operational_db.execute("""
        SELECT
            a.alert_id,
            a.tool_id,
            a.transaction_id,
            a.alert_type,
            a.message,
            a.created_at,
            a.resolved_at,
            t.tool_reference,
            t.tool_name
        FROM alerts AS a
        LEFT JOIN tools AS t
            ON t.tool_id = a.tool_id
        ORDER BY a.created_at DESC
        LIMIT ?
    """, (limit,)).fetchall()

    return [dict(row) for row in rows]


@app.get("/api/maintenance")
def list_maintenance_records(
    limit: int = 100,
    user: User = Depends(get_current_user),
    operational_db=Depends(get_operational_db),
):
    limit = max(1, min(limit, 200))

    rows = operational_db.execute("""
        SELECT
            m.maintenance_id,
            m.tool_id,
            m.performed_by,
            m.start_time,
            m.completion_time,
            m.description,
            t.tool_reference,
            t.tool_name,
            u.full_name AS performed_by_name
        FROM maintenance_records AS m
        LEFT JOIN tools AS t
            ON t.tool_id = m.tool_id
        LEFT JOIN users AS u
            ON u.user_id = m.performed_by
        ORDER BY m.start_time DESC, m.maintenance_id DESC
        LIMIT ?
    """, (limit,)).fetchall()

    return [dict(row) for row in rows]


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
