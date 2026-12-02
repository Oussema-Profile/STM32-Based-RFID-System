# STM32 RFID Maintenance Dashboard

A React + TypeScript dashboard with username/password authentication and a FastAPI backend.

## Features
- Username/password login
- JWT authentication
- Roles: `admin`, `supervisor`, `operator`
- Admin-only operator account management
- Operator overview, cabinet/controller status, active checkouts, recent transactions and alerts
- SQLite database for the initial prototype
- Responsive English UI

## 1. Backend setup (PowerShell)

From the project root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env`. Set a strong `JWT_SECRET_KEY`, and choose the initial administrator username and password.

```powershell
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

The first startup creates the database and seeds the administrator if `INITIAL_ADMIN_USERNAME` and `INITIAL_ADMIN_PASSWORD` are configured.

API docs: http://127.0.0.1:8000/docs

## 2. Frontend setup (another terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

## Initial administrator
Use the values you configured in `.env`:
- `INITIAL_ADMIN_USERNAME`
- `INITIAL_ADMIN_PASSWORD`

Do not commit `.env`.

## Roles
- `admin`: all pages and user account administration
- `supervisor`: operational pages and monitoring
- `operator`: overview, inventory and transaction visibility

## Important prototype limitations
- Dashboard telemetry and sample transactions are demonstration data until the STM32 serial gateway is integrated.
- The API's controller status is initially `simulation`.
- This implementation uses bearer tokens stored in browser localStorage for a local prototype. For production deployment, use HTTPS, secure HttpOnly cookies, CSRF protection where applicable, rate limiting, audit logging, secret management and a hardened database deployment.
- The backend does not infer a confirmed tool checkout from an RFID read. The hardware/event-processing layer must implement validated cabinet access and tool movement logic.
