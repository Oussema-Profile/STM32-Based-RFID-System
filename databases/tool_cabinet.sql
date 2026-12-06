-- STM32 RFID Smart Tool Cabinet
-- Schema only: no employee, RFID, or transaction data.
-- Generated from the active operational database.

PRAGMA foreign_keys = ON;

BEGIN TRANSACTION;

-- table: alerts
CREATE TABLE alerts (
    alert_id INTEGER PRIMARY KEY,
    tool_id INTEGER NOT NULL,
    transaction_id INTEGER,
    alert_type TEXT NOT NULL CHECK (
        alert_type IN ('OVERDUE', 'MAINTENANCE_DUE')
    ),
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    resolved_at TEXT,
    FOREIGN KEY (tool_id) REFERENCES tools(tool_id),
    FOREIGN KEY (transaction_id) REFERENCES tool_transactions(transaction_id)
);

-- table: maintenance_records
CREATE TABLE maintenance_records (
    maintenance_id INTEGER PRIMARY KEY,
    tool_id INTEGER NOT NULL,
    performed_by INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    completion_time TEXT,
    description TEXT,
    FOREIGN KEY (tool_id) REFERENCES tools(tool_id),
    FOREIGN KEY (performed_by) REFERENCES users(user_id)
);

-- table: production_areas
CREATE TABLE production_areas (
    area_id INTEGER PRIMARY KEY,
    area_name TEXT NOT NULL UNIQUE
);

-- table: production_lines
CREATE TABLE production_lines (
    line_id INTEGER PRIMARY KEY,
    line_number INTEGER NOT NULL UNIQUE,
    line_name TEXT NOT NULL,
    area_id INTEGER NOT NULL,
    FOREIGN KEY (area_id) REFERENCES production_areas(area_id)
);

-- table: shifts
CREATE TABLE shifts (
    shift_id INTEGER PRIMARY KEY,
    shift_name TEXT NOT NULL UNIQUE,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL
);

-- table: tool_transactions
CREATE TABLE tool_transactions (
    transaction_id INTEGER PRIMARY KEY,
    tool_id INTEGER NOT NULL,
    collected_by INTEGER NOT NULL,
    assigned_to INTEGER,
    line_id INTEGER,
    shift_id INTEGER,
    purpose TEXT NOT NULL CHECK (
        purpose IN ('PRODUCTION', 'MAINTENANCE')
    ),
    checkout_time TEXT NOT NULL,
    expected_return_time TEXT,
    return_time TEXT,
    usage_hours REAL,
    notes TEXT,
    FOREIGN KEY (tool_id) REFERENCES tools(tool_id),
    FOREIGN KEY (collected_by) REFERENCES users(user_id),
    FOREIGN KEY (assigned_to) REFERENCES users(user_id),
    FOREIGN KEY (line_id) REFERENCES production_lines(line_id),
    FOREIGN KEY (shift_id) REFERENCES shifts(shift_id)
);

-- table: tools
CREATE TABLE tools (
    tool_id INTEGER PRIMARY KEY,
    tool_reference TEXT NOT NULL UNIQUE,
    tool_name TEXT NOT NULL,
    rfid_uid TEXT NOT NULL UNIQUE,
    maintenance_interval_hours REAL,
    accumulated_work_hours REAL NOT NULL DEFAULT 0,
    hours_since_maintenance REAL NOT NULL DEFAULT 0,
    last_maintenance_date TEXT,
    status TEXT NOT NULL DEFAULT 'AVAILABLE'
);

-- table: user_shift_assignments
CREATE TABLE user_shift_assignments (
    assignment_id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL,
    line_id INTEGER NOT NULL,
    shift_id INTEGER NOT NULL,
    valid_from TEXT NOT NULL,
    valid_until TEXT,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (line_id) REFERENCES production_lines(line_id),
    FOREIGN KEY (shift_id) REFERENCES shifts(shift_id)
);

-- table: users
CREATE TABLE users (
    user_id INTEGER PRIMARY KEY,
    full_name TEXT NOT NULL,
    rfid_uid TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK (
        role IN ('OPERATOR', 'LINE_MANAGER', 'MAINTENANCE')
    ),
    active INTEGER NOT NULL DEFAULT 1
);

-- index: one_active_transaction_per_tool
CREATE UNIQUE INDEX one_active_transaction_per_tool
ON tool_transactions(tool_id)
WHERE return_time IS NULL;

-- trigger: block_unavailable_production_tools
CREATE TRIGGER block_unavailable_production_tools
BEFORE INSERT ON tool_transactions
WHEN NEW.purpose = 'PRODUCTION'
AND NOT EXISTS (
    SELECT 1
    FROM tools
    WHERE tool_id = NEW.tool_id
      AND status = 'AVAILABLE'
)
BEGIN
    SELECT RAISE(
        ABORT,
        'Tool unavailable: maintenance required or in progress'
    );
END;

-- trigger: operator_one_tool_limit
CREATE TRIGGER operator_one_tool_limit
BEFORE INSERT ON tool_transactions
WHEN NEW.purpose = 'PRODUCTION'
AND EXISTS (
    SELECT 1 FROM users
    WHERE user_id = NEW.assigned_to
    AND role = 'OPERATOR'
)
AND EXISTS (
    SELECT 1 FROM tool_transactions
    WHERE assigned_to = NEW.assigned_to
    AND purpose = 'PRODUCTION'
    AND return_time IS NULL
)
BEGIN
    SELECT RAISE(ABORT, 'Operator already has an active tool');
END;

COMMIT;
