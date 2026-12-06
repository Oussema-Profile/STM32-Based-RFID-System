
import sqlite3
from datetime import datetime

DB_PATH = r"C:\Users\ousse\Desktop\STM32-Based-RFID-System\databases\tool_cabinet_recovery.db"


def complete_maintenance(maintenance_id, employee_id):

    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()

        cursor.execute("""
            SELECT role
            FROM users
            WHERE user_id = ?
              AND active = 1
        """, (employee_id,))

        user = cursor.fetchone()

        if user is None or user[0] != "MAINTENANCE":
            print("REJECTED: Invalid maintenance employee.")
            return False

        cursor.execute("""
            SELECT tool_id
            FROM maintenance_records
            WHERE maintenance_id = ?
              AND performed_by = ?
              AND completion_time IS NULL
        """, (maintenance_id, employee_id))

        record = cursor.fetchone()

        if record is None:
            print("REJECTED: Active maintenance record not found.")
            return False

        tool_id = record[0]

        completion_time = datetime.now().strftime(
            "%Y-%m-%d %H:%M:%S"
        )

        cursor.execute("""
            UPDATE maintenance_records
            SET completion_time = ?
            WHERE maintenance_id = ?
              AND performed_by = ?
              AND completion_time IS NULL
        """, (completion_time, maintenance_id, employee_id))

        if cursor.rowcount != 1:
            raise sqlite3.Error("Maintenance completion failed.")

        cursor.execute("""
            UPDATE tools
            SET hours_since_maintenance = 0,
                last_maintenance_date = ?,
                status = 'AVAILABLE'
            WHERE tool_id = ?
              AND status = 'UNDER_MAINTENANCE'
        """, (completion_time, tool_id))

        if cursor.rowcount != 1:
            raise sqlite3.Error("Tool status update failed.")

        cursor.execute("""
            UPDATE tool_transactions
            SET return_time = ?
            WHERE tool_id = ?
              AND collected_by = ?
              AND purpose = 'MAINTENANCE'
              AND return_time IS NULL
        """, (completion_time, tool_id, employee_id))

        if cursor.rowcount != 1:
            raise sqlite3.Error(
                "Active maintenance transaction not found or not unique."
            )

        cursor.execute("""
            UPDATE alerts
            SET resolved_at = ?
            WHERE tool_id = ?
              AND alert_type = 'MAINTENANCE_DUE'
              AND resolved_at IS NULL
        """, (completion_time, tool_id))

        resolved_count = cursor.rowcount

        db.commit()

        print("MAINTENANCE COMPLETED SUCCESSFULLY")
        print("Tool ID:", tool_id)
        print("Employee ID:", employee_id)
        print("Completion:", completion_time)
        print("Maintenance alerts resolved:", resolved_count)
        print("Tool status: AVAILABLE")
        print("Hours since maintenance: 0")

        return True

    except sqlite3.Error as error:
        db.rollback()
        print("MAINTENANCE FAILED:", error)
        return False

    finally:
        db.close()

