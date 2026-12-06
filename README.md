# STM32-Based RFID Smart Tool Cabinet

**An RFID-Based Intelligent Cabinet for Tool Tracking and Maintenance Management**

**LEONI Internship Project - Production Technology Department**
**Internship period:** 01 August 2025 - 30 August 2025

---

## Table of Contents

1. Project Overview
2. System Architecture
3. Hardware Components
4. Wiring Configuration
5. How the System Works
6. Firmware Setup
7. Backend Setup
8. Frontend Setup
9. Python Serial Controller
10. Testing and Verification
11. Project Structure
12. Current Limitations
13. Acknowledgements
14. Third-Party Licenses

---

## 1. Project Overview

This project develops an RFID-based intelligent tool cabinet designed to improve the tracking, access control, and maintenance management of **MS90387-1 cable tie tools**.

The system addresses practical industrial tool-management challenges, including misplaced tools, unclear responsibility during shift handovers, limited usage traceability, and maintenance monitoring.

The project integrates:

- STM32 embedded firmware.
- RFID-based user and tool identification.
- Servo-controlled cabinet locking.
- Python serial communication.
- FastAPI backend.
- React/TypeScript web dashboard.
- SQLite application and operational databases.

### Main objectives

- Identify authorized employees using RFID badges.
- Identify tools using RFID tags.
- Control cabinet access through the STM32 controller.
- Record tool checkout and return operations.
- Provide visual and audible feedback.
- Monitor tool maintenance and alerts.
- Display operational information through a web dashboard.

## 2. System Architecture

### System architecture diagram

![STM32 RFID Smart Tool Cabinet Architecture](docs/images/system-architecture.png)

### Main software and hardware layers

| Layer | Technology | Responsibility |
|---|---|---|
| Embedded system | STM32L475VGTx | RFID processing and cabinet control |
| RFID interface | MFRC522 | User and tool identification |
| Communication | USART1 | STM32 and Python serial communication |
| Serial controller | Python | Receives serial messages and coordinates authorization |
| Backend | FastAPI | Authentication, API endpoints and application logic |
| Application database | SQLite | Dashboard users and application transactions |
| Operational database | SQLite | Tools, employees, checkouts, maintenance and alerts |
| Frontend | React, TypeScript, Vite | Management dashboard |

## 3. Hardware Components

| Component | Purpose |
|---|---|
| B-L475E-IOT01A2 development board (STM32L475VGTx) | Main embedded controller |
| MFRC522 RFID module | Reads RFID cards and tags |
| RFID cards/tags | Employee and tool identification |
| Servo motor | Cabinet locking mechanism |
| Green LED | Authorized access indication |
| Red LED | Denied access indication |
| Buzzer | Audible feedback |
| LCD interface | Displays system messages |
| Connecting wires and power supply | Electrical connections |

**Important:** Verify the actual LCD module, servo model, supply voltage and power requirements before reproducing the hardware. Do not power a high-current servo directly from an STM32 GPIO pin.

## 4. Wiring Configuration

The following assignments correspond to the implemented firmware configuration.

| Function | STM32 pin / peripheral |
|---|---|
| MFRC522 CS / SDA | PA2 |
| Green LED | PA3 |
| MFRC522 RST | PA4 |
| SPI1 SCK | PA5 |
| SPI1 MISO | PA6 |
| SPI1 MOSI | PA7 |
| Red LED | PB2 |
| Buzzer | PB4 |
| USART1 TX | PB6 |
| USART1 RX | PB7 |
| I2C1 SCL | PB8 |
| I2C1 SDA | PB9 |
| Servo PWM | PA15 (TIM2_CH1) |

### Communication configuration

- USART1 baud rate: 115200.
- Data bits: 8.
- Parity: None.
- Stop bits: 1.
- Communication format: 8N1.
- RFID communication: SPI1.
- Display communication: I2C1.

The servo uses timer-generated PWM. An appropriate external power supply and common ground must be provided when required.

## 5. How the System Works

### Employee authentication

1. An employee presents an RFID badge.
2. The MFRC522 reads the badge UID.
3. The STM32 sends the identification information through USART1.
4. The Python serial controller processes the request and coordinates authorization.
5. The STM32 waits for the exact `USER:AUTHORIZED` response.
6. If authorized, the cabinet unlocks.
7. The cabinet automatically relocks after 30 seconds.

Unauthorized users are denied access.

### Tool management

1. An employee accesses the cabinet.
2. The employee scans a tool RFID tag.
3. The system identifies the corresponding tool.
4. Checkout and return operations are processed through the software workflow.
5. Tool status and associated records are maintained in the operational database.

### Dashboard

The web dashboard provides:

- User authentication and role-based access.
- Dashboard summaries.
- Tool information.
- Transaction history.
- Active checkouts.
- Alerts.
- Maintenance records.
- User management.

The application supports administrator and supervisor accounts, with role-based permissions.

## 6. Firmware Setup

### Requirements

- STM32CubeIDE.
- STM32CubeMX (if configuration changes are needed).
- ST-LINK programming/debugging interface.
- B-L475E-IOT01A2 development board.

### Firmware project

Open the firmware project using STM32CubeIDE.

The actual CubeMX configuration file is:

```text
firmware/Desktop.ioc
```

Main source files are located in:

```text
firmware/Core/Inc/
firmware/Core/Src/
```

### Build and flash

1. Open the firmware project in STM32CubeIDE.
2. Confirm the target board and project configuration.
3. Build the project.
4. Connect the board through ST-LINK.
5. Flash the generated firmware.
6. Verify the serial communication.

**Verification status:** The firmware has been successfully built, flashed and tested on the physical STM32 board.

Generated build files are not required in the source repository.

## 7. Backend Setup

### Requirements

- Python 3.10 or compatible version.
- pip.

### Create a virtual environment

From the project root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### Configure environment variables

Create `.env` only if it does not already exist:

```powershell
if (!(Test-Path .env)) {
    Copy-Item .env.example .env
}
```

Edit `.env` and configure:

```env
JWT_SECRET_KEY=YOUR_LONG_RANDOM_SECRET
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480

DATABASE_URL=sqlite:///./stm32_rfid.db

CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

INITIAL_ADMIN_USERNAME=admin
INITIAL_ADMIN_PASSWORD=YOUR_STRONG_ADMIN_PASSWORD

STM32_OPERATIONAL_DB_PATH=databases/tool_cabinet_recovery.db
```

Use private, strong credentials. Never commit `.env` or expose account passwords.

### Database configuration

The project uses two separate SQLite databases.

**Application database**

```text
stm32_rfid.db
```

Stores application-level information such as dashboard users and application transactions. It is created automatically by the backend.

**Operational database**

```text
databases/tool_cabinet_recovery.db
```

Contains operational information, including:

- Employees.
- Tools.
- Tool transactions.
- Production lines and areas.
- Shifts.
- Maintenance records.
- Alerts.

The backend accesses the operational database in read-only mode.

The repository contains the database schema file:

```text
databases/tool_cabinet.sql
```

The local operational database is not included in Git because it contains project records.

### Start the backend

From the project root:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

Health endpoint:

```text
http://127.0.0.1:8000/api/health
```

## 8. Frontend Setup

### Requirements

- Node.js.
- npm.

Open another terminal:

```powershell
Set-Location frontend
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

The frontend communicates with the backend through the configured API proxy.

### Production build

To verify and build the frontend:

```powershell
npm run build
```

The production output is generated in:

```text
frontend/dist/
```

Generated output is excluded from Git.

## 9. Python Serial Controller

The Python controller handles communication between the STM32 board and the software system.

Location:

```text
python-controller/
```

Main scripts:

| Script | Purpose |
|---|---|
| `serial_receiver.py` | Receives and processes STM32 serial messages |
| `checkout.py` | Tool checkout workflow |
| `return_tool.py` | Tool return workflow |
| `check_alerts.py` | Alert checking |
| `check_maintenance.py` | Maintenance checking |
| `check_overdue.py` | Overdue checkout checking |
| `complete_maintenance.py` | Maintenance completion |
| `run_checks.py` | Runs the checking workflows |

### Serial communication

The serial receiver communicates with the STM32 through USART1 using 115200 baud, 8N1.

The serial port must match the COM port assigned to the connected ST-LINK virtual COM interface.

Before running the controller:

1. Connect the STM32 board.
2. Confirm the assigned COM port.
3. Check the database path configuration.
4. Ensure the required Python dependencies are installed.
5. Start the serial receiver.

Example:

```powershell
Set-Location python-controller
python serial_receiver.py
```

If the COM port or database location changes, update the corresponding configuration in the Python controller.

## 10. Testing and Verification

The following project functions have been tested.

| Test | Result |
|---|---|
| STM32 firmware compilation | Successful |
| Firmware flashing | Successful |
| RFID employee identification | Successful |
| Authorized employee authentication | Successful |
| Unauthorized access handling | Implemented |
| Cabinet servo unlocking | Successful |
| Automatic relocking | Implemented and tested |
| USART1 serial communication | Successful |
| Tool identification | Successful |
| Tool checkout and return workflow | Successful |
| Maintenance workflow | Tested |
| Backend startup | Successful |
| Backend API health check | Successful |
| Frontend production build | Successful |
| Dashboard authentication | Tested |
| Six supervisor accounts | Created and verified active |

### Important verification distinction

The API health endpoint currently reports its device source as `simulation`. This is an API health/status label and does not mean that the physical RFID reader or STM32 serial communication has not been tested.

The serial communication and hardware workflows are separate from the dashboard health endpoint.

## 11. Project Structure

```text
STM32-Based-RFID-System/
|
|-- backend/
|   |-- __init__.py
|   |-- main.py
|   |-- database.py
|   |-- dependencies.py
|   |-- models.py
|   |-- operational_db.py
|   |-- schemas.py
|   |-- security.py
|   `-- seed.py
|
|-- databases/
|   `-- tool_cabinet.sql
|
|-- docs/
|   `-- images/
|       `-- system-architecture.png
|
|-- firmware/
|   |-- Core/
|   |   |-- Inc/
|   |   |-- Src/
|   |   `-- Startup/
|   |-- Drivers/
|   |-- Middlewares/
|   |-- USB_DEVICE/
|   `-- Desktop.ioc
|
|-- frontend/
|   |-- src/
|   |-- package.json
|   |-- package-lock.json
|   `-- vite.config.ts
|
|-- python-controller/
|   |-- serial_receiver.py
|   |-- checkout.py
|   |-- return_tool.py
|   |-- check_alerts.py
|   |-- check_maintenance.py
|   |-- check_overdue.py
|   |-- complete_maintenance.py
|   `-- run_checks.py
|
|-- .env.example
|-- .gitignore
|-- README.md
`-- requirements.txt
```

Local environment files, databases containing operational records, Python virtual environments and generated build artifacts are intentionally excluded from version control.

## 12. Current Limitations

- The dashboard health endpoint currently identifies its device source as simulation.
- The physical hardware and serial communication have been tested separately from the dashboard health indicator.
- The Python controller may require COM-port and database-path adjustments when moved to another computer.
- Hardware operation depends on the actual wiring, power supply, RFID tags, servo and display.
- The final industrial cabinet enclosure and production installation are outside the scope of this software repository.

## 13. Acknowledgements

This project was carried out during an internship at **LEONI, Menzel Hayet site, Production Technology Department**, from **01 August 2025 to 30 August 2025**.

Special thanks to **Mr. Rami Attia** for his guidance and support, and to the LEONI collaborators who contributed to the internship experience.

## 14. Third-Party Licenses

The firmware repository includes STMicroelectronics software components and their associated license files.

Preserve the original license notices and consult the applicable license files before redistributing or modifying third-party components.

---

**Developed as an internship project at LEONI Tunisia.**