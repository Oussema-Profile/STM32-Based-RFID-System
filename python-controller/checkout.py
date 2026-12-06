
import sqlite3
from datetime import datetime, timedelta

DB_PATH = r"C:\Users\ousse\Desktop\STM32-Based-RFID-System\databases\tool_cabinet_recovery.db"


def checkout_tool(tool_id, collected_by, line_id=None, shift_id=None):

    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()

        checkout_time = datetime.now()
        checkout_text = checkout_time.strftime("%Y-%m-%d %H:%M:%S")
        today = checkout_time.strftime("%Y-%m-%d")

        cursor.execute("""
            SELECT role, active
            FROM users
            WHERE user_id = ?
        """, (collected_by,))

        collector = cursor.fetchone()

        if collector is None or collector[1] != 1:
            print("REJECTED: Invalid or inactive collector.")
            return False

        role = collector[0]

        if role == "MAINTENANCE":
            purpose = "MAINTENANCE"
            assigned_to = collected_by
            expected_return_text = None
            line_id = None
            shift_id = None

        elif role == "LINE_MANAGER":

            if line_id is None or shift_id is None:
                print("REJECTED: Production line and shift required.")
                return False

            cursor.execute("""
                SELECT 1
                FROM user_shift_assignments
                WHERE user_id = ?
                  AND line_id = ?
                  AND shift_id = ?
                  AND valid_from <= ?
                  AND (valid_until IS NULL OR valid_until >= ?)
            """, (
                collected_by,
                line_id,
                shift_id,
                today,
                today
            ))

            if cursor.fetchone() is None:
                print("REJECTED: Manager is not assigned to this line and shift.")
                return False

            purpose = "PRODUCTION"
            assigned_to = collected_by

            expected_return_text = (
                checkout_time + timedelta(hours=8)
            ).strftime("%Y-%m-%d %H:%M:%S")

        else:
            print("REJECTED: Unauthorized collector role.")
            return False

        cursor.execute("""
            SELECT status, tool_reference
            FROM tools
            WHERE tool_id = ?
        """, (tool_id,))

        tool = cursor.fetchone()

        if tool is None:
            print("REJECTED: Tool not found.")
            return False

        if tool[0] != "AVAILABLE":
            print("REJECTED: Tool unavailable.")
            return False

        cursor.execute("""
            INSERT INTO tool_transactions (
                tool_id,
                collected_by,
                assigned_to,
                line_id,
                shift_id,
                purpose,
                checkout_time,
                expected_return_time
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            tool_id,
            collected_by,
            assigned_to,
            line_id,
            shift_id,
            purpose,
            checkout_text,
            expected_return_text
        ))

        if purpose == "MAINTENANCE":
            new_status = "UNDER_MAINTENANCE"
        else:
            new_status = "CHECKED_OUT"

        cursor.execute("""
            UPDATE tools
            SET status = ?
            WHERE tool_id = ?
              AND status = 'AVAILABLE'
        """, (new_status, tool_id))

        if cursor.rowcount != 1:
            raise sqlite3.Error("Could not update tool status.")

        if purpose == "MAINTENANCE":

            cursor.execute("""
                INSERT INTO maintenance_records (
                    tool_id,
                    performed_by,
                    start_time,
                    completion_time
                )
                VALUES (?, ?, ?, NULL)
            """, (tool_id, collected_by, checkout_text))

        db.commit()

        print("TOOL CHECKOUT SUCCESSFUL")
        print("Tool:", tool[1])
        print("Purpose:", purpose)
        print("Collected by:", collected_by)
        print("Assigned to:", assigned_to)
        print("Production line:", line_id)
        print("Shift:", shift_id)
        print("Checkout:", checkout_text)
        print("Expected return:", expected_return_text)
        print("New tool status:", new_status)

        return True

    except sqlite3.IntegrityError as error:
        db.rollback()
        print("CHECKOUT REJECTED:", error)
        return False

    except sqlite3.Error as error:
        db.rollback()
        print("DATABASE ERROR:", error)
        return False

    finally:
        db.close()

