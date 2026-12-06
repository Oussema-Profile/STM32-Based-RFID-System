
import sqlite3
from datetime import datetime

DB_PATH = r"C:\Users\ousse\Desktop\STM32-Based-RFID-System\databases\tool_cabinet_recovery.db"


def check_maintenance():

    db = sqlite3.connect(DB_PATH)

    try:
        cursor = db.cursor()

        cursor.execute("""
            SELECT
                t.tool_id,
                t.tool_reference,
                t.hours_since_maintenance,
                t.maintenance_interval_hours
            FROM tools t
            WHERE t.maintenance_interval_hours IS NOT NULL
              AND t.maintenance_interval_hours > 0
              AND t.hours_since_maintenance >= t.maintenance_interval_hours
              AND t.status NOT IN (
                  'UNDER_MAINTENANCE',
                  'MAINTENANCE_DUE'
              )
              AND NOT EXISTS (
                  SELECT 1
                  FROM tool_transactions tr
                  WHERE tr.tool_id = t.tool_id
                    AND tr.return_time IS NULL
              )
        """)

        tools_due = cursor.fetchall()

        created_count = 0

        for tool_id, reference, hours, interval in tools_due:

            now = datetime.now().strftime(
                "%Y-%m-%d %H:%M:%S"
            )

            cursor.execute("""
                UPDATE tools
                SET status = 'MAINTENANCE_DUE'
                WHERE tool_id = ?
            """, (tool_id,))

            message = (
                f"{reference} requires maintenance. "
                f"Working hours since maintenance: "
                f"{hours:.2f} / {interval:.2f}"
            )

            cursor.execute("""
                INSERT INTO alerts (
                    tool_id,
                    transaction_id,
                    alert_type,
                    message,
                    created_at
                )
                SELECT ?, NULL, 'MAINTENANCE_DUE', ?, ?
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM alerts
                    WHERE tool_id = ?
                      AND alert_type = 'MAINTENANCE_DUE'
                      AND resolved_at IS NULL
                )
            """, (
                tool_id,
                message,
                now,
                tool_id
            ))

            if cursor.rowcount == 1:
                created_count += 1
                print("MAINTENANCE ALERT CREATED:", message)
            else:
                print("MAINTENANCE STILL DUE:", reference)

        db.commit()

        print("Tools newly marked for maintenance:", len(tools_due))
        print("New alerts created:", created_count)

        if not tools_due:
            print("No new tools require maintenance.")

    except sqlite3.Error as error:
        db.rollback()
        print("DATABASE ERROR:", error)

    finally:
        db.close()


if __name__ == "__main__":
    check_maintenance()

