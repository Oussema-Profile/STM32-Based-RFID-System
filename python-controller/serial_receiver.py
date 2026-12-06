
import sqlite3
import serial
from datetime import datetime

from checkout import checkout_tool
from return_tool import return_tool
from complete_maintenance import complete_maintenance


DB_PATH = r"C:\Users\ousse\Desktop\STM32-Based-RFID-System\databases\tool_cabinet_recovery.db"

SERIAL_PORT = "COM7"
BAUD_RATE = 115200

active_user_id = None
active_user_name = None
active_user_role = None


def send_response(stm32, message):
    print("STM32 RESPONSE:", message)

    try:
        stm32.write((message + "\r\n").encode("utf-8"))
        stm32.flush()
    except serial.SerialException as error:
        print("UART SEND ERROR:", error)


def identify_user(uid):
    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()

        cursor.execute("""
            SELECT user_id, full_name, role
            FROM users
            WHERE UPPER(REPLACE(rfid_uid, ' ', '')) = ?
              AND active = 1
        """, (uid,))

        return cursor.fetchone()

    finally:
        db.close()


def identify_tool(uid):
    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()

        cursor.execute("""
            SELECT tool_id, tool_reference, status
            FROM tools
            WHERE UPPER(REPLACE(rfid_uid, ' ', '')) = ?
        """, (uid,))

        return cursor.fetchone()

    finally:
        db.close()


def get_manager_assignment(user_id):
    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()
        today = datetime.now().strftime("%Y-%m-%d")

        cursor.execute("""
            SELECT line_id, shift_id
            FROM user_shift_assignments
            WHERE user_id = ?
              AND valid_from <= ?
              AND (valid_until IS NULL OR valid_until >= ?)
            ORDER BY valid_from DESC
        """, (user_id, today, today))

        assignments = cursor.fetchall()

        if len(assignments) != 1:
            return None

        return assignments[0]

    finally:
        db.close()


def get_active_transaction(tool_id):
    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()

        cursor.execute("""
            SELECT transaction_id, collected_by, purpose
            FROM tool_transactions
            WHERE tool_id = ?
              AND return_time IS NULL
        """, (tool_id,))

        return cursor.fetchone()

    finally:
        db.close()


def get_open_maintenance_record(tool_id, employee_id):
    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()

        cursor.execute("""
            SELECT maintenance_id
            FROM maintenance_records
            WHERE tool_id = ?
              AND performed_by = ?
              AND completion_time IS NULL
        """, (tool_id, employee_id))

        record = cursor.fetchone()

        return record[0] if record else None

    finally:
        db.close()


def process_user(uid, stm32):
    global active_user_id
    global active_user_name
    global active_user_role

    user = identify_user(uid)

    if user is None:
        active_user_id = None
        active_user_name = None
        active_user_role = None

        print("UNKNOWN OR INACTIVE EMPLOYEE:", uid)
        send_response(stm32, "RESULT:REJECTED:UNKNOWN_USER")
        return

    active_user_id, active_user_name, active_user_role = user

    print("\nEMPLOYEE IDENTIFIED")
    print("Name:", active_user_name)
    print("Role:", active_user_role)
    print("User ID:", active_user_id)

    send_response(stm32, "USER:AUTHORIZED")


def process_tool(uid, stm32):

    if active_user_id is None:
        print("REJECTED: Scan an employee badge first.")
        send_response(stm32, "RESULT:REJECTED:SCAN_BADGE_FIRST")
        return

    tool = identify_tool(uid)

    if tool is None:
        print("UNKNOWN TOOL:", uid)
        send_response(stm32, "RESULT:REJECTED:UNKNOWN_TOOL")
        return

    tool_id, tool_reference, tool_status = tool

    print("\nTOOL IDENTIFIED")
    print("Reference:", tool_reference)
    print("Status:", tool_status)
    print("Employee:", active_user_name)

    transaction = get_active_transaction(tool_id)

    # CASE 1: Tool already has an active transaction

    if transaction is not None:

        transaction_id, collector, purpose = transaction

        # MAINTENANCE TRANSACTION

        if purpose == "MAINTENANCE":

            # Only the maintenance employee who collected
            # the tool can complete its maintenance.

            if (
                active_user_role != "MAINTENANCE"
                or active_user_id != collector
            ):
                print(
                    "REJECTED: Maintenance is in progress. "
                    "Only the assigned maintenance employee "
                    "can complete it."
                )

                send_response(
                    stm32,
                    "RESULT:REJECTED:MAINTENANCE_IN_PROGRESS"
                )
                return

            maintenance_id = get_open_maintenance_record(
                tool_id,
                active_user_id
            )

            if maintenance_id is None:
                print("REJECTED: No open maintenance record found.")
                send_response(
                    stm32,
                    "RESULT:REJECTED:MAINTENANCE_RECORD_NOT_FOUND"
                )
                return

            success = complete_maintenance(
                maintenance_id,
                active_user_id
            )

            if success:
                send_response(
                    stm32,
                    "RESULT:MAINTENANCE_COMPLETED"
                )
            else:
                send_response(
                    stm32,
                    "RESULT:REJECTED:MAINTENANCE_FAILED"
                )

            return

        # PRODUCTION TRANSACTION

        elif purpose == "PRODUCTION":

            success = return_tool(
                active_user_id,
                tool_id
            )

            if success:
                send_response(
                    stm32,
                    "RESULT:RETURN_SUCCESS"
                )
            else:
                send_response(
                    stm32,
                    "RESULT:REJECTED:RETURN_FAILED"
                )

            return

        else:
            print("REJECTED: Unknown transaction purpose.")
            send_response(
                stm32,
                "RESULT:REJECTED:UNKNOWN_PURPOSE"
            )
            return

    # CASE 2: No active transaction - attempt checkout

    if active_user_role == "LINE_MANAGER":

        assignment = get_manager_assignment(active_user_id)

        if assignment is None:
            print("REJECTED: No unique active line/shift assignment.")
            send_response(
                stm32,
                "RESULT:REJECTED:NO_ASSIGNMENT"
            )
            return

        line_id, shift_id = assignment

        success = checkout_tool(
            tool_id,
            active_user_id,
            line_id,
            shift_id
        )

    elif active_user_role == "MAINTENANCE":

        success = checkout_tool(
            tool_id,
            active_user_id
        )

    else:
        print("REJECTED: Operators cannot check out tools.")
        send_response(
            stm32,
            "RESULT:REJECTED:UNAUTHORIZED_ROLE"
        )
        return

    if success:
        send_response(stm32, "RESULT:CHECKOUT_SUCCESS")
    else:
        send_response(
            stm32,
            "RESULT:REJECTED:CHECKOUT_FAILED"
        )


def process_message(message, stm32):
    global active_user_id
    global active_user_name
    global active_user_role

    print("STM32:", message)

    if message.startswith("USER_UID:"):

        uid = (
            message.split(":", 1)[1]
            .strip()
            .replace(" ", "")
            .upper()
        )

        process_user(uid, stm32)

    elif message.startswith("TOOL_UID:"):

        uid = (
            message.split(":", 1)[1]
            .strip()
            .replace(" ", "")
            .upper()
        )

        process_tool(uid, stm32)

    elif message == "CABINET LOCKED":

        active_user_id = None
        active_user_name = None
        active_user_role = None

        print("Employee session cleared.")


def start_receiver():

    print("STM32 TOOL CABINET - DATABASE CONTROLLER")
    print("----------------------------------------")

    try:
        with serial.Serial(
            port=SERIAL_PORT,
            baudrate=BAUD_RATE,
            timeout=1
        ) as stm32:

            print("Connected to", SERIAL_PORT)
            print("Waiting for RFID events...\n")

            while True:

                raw_message = stm32.readline()

                if not raw_message:
                    continue

                message = raw_message.decode(
                    "utf-8",
                    errors="replace"
                ).strip()

                if message:

                    timestamp = datetime.now().strftime(
                        "%Y-%m-%d %H:%M:%S"
                    )

                    print(f"\n[{timestamp}]")
                    process_message(message, stm32)

    except serial.SerialException as error:
        print("SERIAL CONNECTION ERROR:", error)

    except KeyboardInterrupt:
        print("\nSerial controller stopped.")


if __name__ == "__main__":
    start_receiver()

