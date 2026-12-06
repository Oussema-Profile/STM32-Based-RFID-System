
import sqlite3
from datetime import datetime

DB_PATH = r"C:\Users\ousse\Desktop\STM32-Based-RFID-System\databases\tool_cabinet_recovery.db"


def check_overdue():

    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()

        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        cursor.execute("""
            SELECT
                transaction_id,
                tool_id,
                assigned_to,
                expected_return_time
            FROM tool_transactions
            WHERE purpose = 'PRODUCTION'
              AND return_time IS NULL
              AND expected_return_time IS NOT NULL
              AND expected_return_time <= ?
        """, (now,))

        overdue_transactions = cursor.fetchall()

        created_count = 0

        for transaction_id, tool_id, assigned_to, deadline in overdue_transactions:

            cursor.execute("""
                SELECT alert_id
                FROM alerts
                WHERE transaction_id = ?
                  AND alert_type = 'OVERDUE'
                  AND resolved_at IS NULL
            """, (transaction_id,))

            existing_alert = cursor.fetchone()

            if existing_alert is None:

                message = (
                    f"Tool ID {tool_id}, assigned to user "
                    f"{assigned_to}, was not returned by "
                    f"its deadline: {deadline}"
                )

                cursor.execute("""
                    INSERT INTO alerts (
                        tool_id,
                        transaction_id,
                        alert_type,
                        message,
                        created_at
                    )
                    VALUES (?, ?, 'OVERDUE', ?, ?)
                """, (
                    tool_id,
                    transaction_id,
                    message,
                    now
                ))

                created_count += 1
                print("OVERDUE ALERT CREATED:", message)

        db.commit()

        print("Overdue transactions found:", len(overdue_transactions))
        print("New alerts created:", created_count)

        if not overdue_transactions:
            print("No overdue tools.")

    except sqlite3.Error as error:
        db.rollback()
        print("OVERDUE CHECK FAILED:", error)

    finally:
        db.close()


if __name__ == "__main__":
    check_overdue()

