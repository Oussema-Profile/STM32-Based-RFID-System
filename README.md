# STM32-Based RFID Smart Tool Cabinet

**An RFID-Based Intelligent Cabinet for Tool Tracking and Maintenance Management**
**LEONI Internship Project - Production Technology Department**
**Internship period:** 01 August 2025 - 30 August 2025


---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Implemented System](#2-implemented-system)
3. [Hardware Components](#3-hardware-components)
4. [Wiring Configuration](#4-wiring-configuration)
5. [How the System Works](#5-how-the-system-works)
6. [Firmware Setup](#6-firmware-setup)
7. [Backend Setup](#7-backend-setup)
8. [Frontend Setup](#8-frontend-setup)
9. [Screenshots and Photos](#9-screenshots-and-photos)
10. [Testing](#10-testing)
11. [Project Structure](#11-project-structure)
12. [Current Limitations](#12-current-limitations)
13. [Acknowledgements](#13-acknowledgements)
14. [Third-Party Licenses](#14-third-party-licenses)

---

## 1. Project Overview

The project develops an RFID-based tool cabinet intended to improve the tracking, access control, and maintenance management of **MS90387-1 cable tie tools**.

The industrial use case addresses practical tool-management issues such as misplaced tools, unclear responsibility during shift handovers, limited usage traceability, and the need to identify tools that require maintenance.

The repository contains an STM32 firmware project, a FastAPI backend, and a React/TypeScript dashboard.

### Main objectives

- Identify authorized users using RFID badges.
- Identify tools using RFID tags.
- Control cabinet access through the embedded controller and servo mechanism.
- Provide visual and audible feedback using LEDs, a buzzer, and the display.
- Record tool-related activity in the software system.
- Present tool, transaction, alert, and maintenance information through a web dashboard.

## 2. Implemented System

The current repository implementation is based on the following architecture:

### System Architecture

![STM32 RFID Smart Tool Cabinet - Technical Architecture](docs/images/system-architecture.png)

### System photos



## 3. Hardware Components

| Component | Purpose |
|---|---|
| B-L475E-IOT01A2 development board (STM32L475VGTx) | Main controller for RFID handling and cabinet logic |
| MFRC522 RFID module | Reads RFID cards/tags through SPI |
| RFID cards/tags | Identify authorized users and tracked tools |
| Servo motor | Operates the cabinet locking mechanism |
| Green LED | Indicates an allowed / available state |
| Red LED | Indicates a denied or maintenance-related state |
| Buzzer | Provides audible alerts and feedback |
| LCD interface | Displays prompts and system messages |
| Connecting wires and power supply | Electrical connections and power for the prototype |

**Important:** Verify the exact LCD module, servo model, buzzer voltage, and power-supply ratings against the physical prototype before reproducing the circuit. Do not power a servo or other high-current load directly from an STM32 GPIO pin.



## 4. Wiring Configuration

The following pin assignments are taken from the current firmware configuration.

| Function | STM32 pin / peripheral |
|---|---|
| MFRC522 chip select (CS / SDA) | PA2 |
| Green LED | PA3 |
| MFRC522 reset (RST) | PA4 |
| SPI1 clock (SCK) | PA5 |
| SPI1 master-in / slave-out (MISO) | PA6 |
| SPI1 master-out / slave-in (MOSI) | PA7 |
| Red LED | PB2 |
| Buzzer | PB4 |
| USART1 TX | PB6 |
| USART1 RX | PB7 |
| I2C1 SCL | PB8 |
| I2C1 SDA | PB9 |
| Servo PWM | PA15 (TIM2_CH1) |

### Connection notes

- Connect the MFRC522 to the STM32 using the SPI1 signals and the configured chip-select and reset pins.
- Check the MFRC522 module's supply-voltage requirements before connecting it.
- The servo signal is generated using the configured timer PWM output. Use a suitable external supply if required, with a common ground.
- USART1 is configured for serial communication at **115200 baud, 8 data bits, no parity, and 1 stop bit (8N1)**.
- I2C1 is configured on PB8/PB9 for the display/interface hardware used by the firmware.


## 5. How the System Works

The current firmware implements the following general workflow:

1. The RFID reader scans a presented card/tag.
2. The STM32 firmware checks the scanned identifier against the identifiers configured in the firmware.
3. The controller applies the access and tool-handling logic.
4. The servo mechanism operates the cabinet lock when access is authorized.
5. LEDs, the buzzer, and the display provide status and warning feedback.
6. The firmware uses USART1 to exchange RFID-related messages with an external system.

The firmware includes separate handling for user identification and tool identification. Tool scanning is tied to the cabinet access state. After successful RFID authentication, the cabinet unlocks for 30 seconds and then automatically relocks.

### Software dashboard

The web application provides views for authentication, dashboard information, tools, transactions, active checkouts, alerts, and maintenance records.





## 6. Firmware Setup

### Requirements

- STM32CubeIDE
- STM32CubeMX (if configuration changes are needed)
- ST-LINK-compatible programming/debugging connection
- B-L475E-IOT01A2 development board

### Project configuration

Open the firmware project in STM32CubeIDE. The active CubeMX configuration is:

```text
firmware/STM32-RFID-Firmware.ioc
```

Build the project in STM32CubeIDE, connect the board using the supported ST-LINK interface, and flash the generated firmware.



## 7. Backend Setup

### Requirements

- Python 3.10 or a compatible version supported by the dependencies
- pip

From the repository root, create and activate a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create a local environment file:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and configure at least:

```env
JWT_SECRET_KEY=REPLACE_WITH_A_LONG_RANDOM_SECRET
INITIAL_ADMIN_USERNAME=your_admin_username
INITIAL_ADMIN_PASSWORD=your_strong_admin_password
STM32_OPERATIONAL_DB_PATH=databases/tool_cabinet_recovery.db
```

Use a strong, private JWT secret and administrator password. Do not commit `.env` or private credentials.

This repository includes the two original SQLite databases used by the project:

- `stm32_rfid.db`: Dashboard application database containing users and transactions.
- `databases/tool_cabinet_recovery.db`: Operational database containing users, tools, production information, maintenance records, alerts, and tool transactions.

These are the original project databases, not demo copies. Their existing records and database structures are retained. The operational database connection is configured as read-only by the backend.

Start the API from the repository root:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

API documentation is available at:

```text
http://127.0.0.1:8000/docs
```

## 8. Frontend Setup

### Requirements

- Node.js
- npm

Open a second terminal:

```powershell
Set-Location frontend
npm install
npm run dev
```

Open the local URL printed by Vite, normally:

```text
http://localhost:5173
```

The frontend expects the backend API to be available at the URL configured by the frontend application.


## 9. Screenshots and Photos

The system architecture diagram is included in docs/images/system-architecture.png.

Additional hardware photos and application screenshots can be added to docs/images/ when available.
## 10. Testing

Suggested checks when reproducing the project:

- Confirm that the STM32 board is detected by STM32CubeIDE and can be programmed.
- Verify MFRC522 communication over SPI.
- Test authorized and unauthorized RFID identifiers.
- Verify servo lock and unlock behavior.
- Verify green/red LED indications.
- Verify buzzer and display feedback.
- Check USART1 communication using a serial terminal configured for 115200 8N1.
- Start the backend and check `GET /api/health`.
- Start the frontend and verify that the dashboard can communicate with the API.

The firmware has not been independently build-verified as part of this README preparation. Build it in STM32CubeIDE on your setup before relying on the result.

## 11. Project Structure

```text
STM32-Based-RFID-System/
|-- firmware/
|   |-- Core/
|   |   |-- Inc/
|   |   |-- Src/
|   |   `-- Startup/
|   |-- Drivers/
|   |-- Middlewares/
|   |-- USB_DEVICE/
|   `-- STM32-RFID-Firmware.ioc
|-- backend/
|   |-- main.py
|   |-- database.py
|   |-- dependencies.py
|   |-- models.py
|   |-- operational_db.py
|   |-- schemas.py
|   |-- security.py
|   `-- seed.py
|-- frontend/
|   |-- src/
|   |-- package.json
|   `-- ...
|-- docs/
|   `-- images/
|-- .env.example
|-- .gitignore
|-- requirements.txt
`-- README.md
```

## 12. Current Limitations

- The backend health information currently identifies the device source as simulation. A complete live serial gateway between the STM32 and backend is not implemented.
- The repository includes the original operational and dashboard SQLite databases.
- Hardware behavior depends on the actual wiring, power supply, actuator, RFID tags/cards, and display connected to the board.
- The physical cabinet enclosure and final industrial installation are outside the scope of the software repository.

## 13. Acknowledgements

This project was carried out during an internship at **LEONI, Menzel Hayet site, Production Technology Department**, from **01 August 2025 to 30 August 2025**.

Special thanks to **Mr. Rami Attia** for his guidance and support, and to the LEONI collaborators who contributed to the internship experience.

## 14. Third-Party Licenses

The firmware repository includes STMicroelectronics software components and their associated license files. Preserve the license notices and consult the license files distributed with the corresponding components before redistributing or modifying them.

---

*Developed as an internship project at LEONI Tunisia.*
