
import sqlite3
from datetime import datetime

DB_PATH = r"C:\Users\ousse\Desktop\STM32-Based-RFID-System\databases\tool_cabinet_recovery.db"


def return_tool(user_id, tool_id):

    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()

        cursor.execute("""
            SELECT role, active
            FROM users
            WHERE user_id = ?
        """, (user_id,))

        user = cursor.fetchone()

        if user is None or user[1] != 1:
            print("RETURN REJECTED: Invalid or inactive user.")
            return False

        user_role = user[0]

        cursor.execute("""
            SELECT transaction_id, collected_by, assigned_to,
                   purpose, checkout_time
            FROM tool_transactions
            WHERE tool_id = ?
              AND return_time IS NULL
        """, (tool_id,))

        transaction = cursor.fetchone()

        if transaction is None:
            print("RETURN REJECTED: No active checkout found.")
            return False

        transaction_id, collector, assignee, purpose, checkout_text = transaction

        if purpose == "PRODUCTION":

            if user_role != "MAINTENANCE":
                if user_id != collector and user_id != assignee:
                    print("RETURN REJECTED: User is not authorized.")
                    return False

        elif purpose == "MAINTENANCE":

            if user_role != "MAINTENANCE":
                print("RETURN REJECTED: Only maintenance employees can return maintenance tools.")
                return False

        else:
            print("RETURN REJECTED: Unknown transaction purpose.")
            return False

        checkout_time = datetime.strptime(
            checkout_text, "%Y-%m-%d %H:%M:%S"
        )

        return_time = datetime.now()

        if return_time < checkout_time:
            print("RETURN REJECTED: Invalid return time.")
            return False

        return_text = return_time.strftime(
            "%Y-%m-%d %H:%M:%S"
        )

        usage_hours = None

        if purpose == "PRODUCTION":
            usage_hours = (
                return_time - checkout_time
            ).total_seconds() / 3600

        cursor.execute("""
            UPDATE tool_transactions
            SET return_time = ?,
                usage_hours = ?
            WHERE transaction_id = ?
              AND return_time IS NULL
        """, (return_text, usage_hours, transaction_id))

        if cursor.rowcount != 1:
            raise sqlite3.Error("Transaction could not be closed.")

        if purpose == "PRODUCTION":

            cursor.execute("""
                UPDATE tools
                SET accumulated_work_hours =
                        accumulated_work_hours + ?,
                    hours_since_maintenance =
                        hours_since_maintenance + ?,
                    status = 'AVAILABLE'
                WHERE tool_id = ?
                  AND status = 'CHECKED_OUT'
            """, (usage_hours, usage_hours, tool_id))

            if cursor.rowcount != 1:
                raise sqlite3.Error(
                    "Could not update production tool status."
                )

            cursor.execute("""
                UPDATE alerts
                SET resolved_at = ?
                WHERE transaction_id = ?
                  AND alert_type = 'OVERDUE'
                  AND resolved_at IS NULL
            """, (return_text, transaction_id))

            resolved_count = cursor.rowcount

        else:
            resolved_count = 0

        db.commit()

        print("TOOL RETURN SUCCESSFUL")
        print("Transaction ID:", transaction_id)
        print("Tool ID:", tool_id)
        print("Purpose:", purpose)
        print("Return time:", return_text)

        if purpose == "PRODUCTION":

            print("Usage hours:", round(usage_hours, 4))
            print("Overdue alerts resolved:", resolved_count)

            cursor.execute("""
                SELECT accumulated_work_hours,
                       hours_since_maintenance,
                       maintenance_interval_hours,
                       status
                FROM tools
                WHERE tool_id = ?
            """, (tool_id,))

            counters = cursor.fetchone()

            print("Total working hours:", round(counters[0], 4))
            print("Hours since maintenance:", round(counters[1], 4))
            print("Maintenance interval:", counters[2])
            print("New tool status:", counters[3])

            if (
                counters[2] is not None
                and counters[1] >= counters[2]
            ):
                print("WARNING: MAINTENANCE DUE!")
                print("Run check_maintenance.py.")

        else:
            print("Maintenance checkout closed.")
            print("Complete the maintenance procedure separately.")

        return True

    except (sqlite3.Error, ValueError) as error:
        db.rollback()
        print("RETURN FAILED:", error)
        return False

    finally:
        db.close()

