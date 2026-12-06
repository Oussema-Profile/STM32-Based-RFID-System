
import sqlite3

DB_PATH = r"C:\Users\ousse\Desktop\STM32-Based-RFID-System\databases\tool_cabinet_recovery.db"

db = sqlite3.connect(DB_PATH)

cursor = db.cursor()

cursor.execute("""
    SELECT
        alert_id,
        tool_id,
        transaction_id,
        alert_type,
        resolved_at
    FROM alerts
    WHERE alert_type = 'OVERDUE'
""")

alerts = cursor.fetchall()

print("OVERDUE ALERT HISTORY:")

for alert in alerts:
    print(alert)

if not alerts:
    print("No overdue alerts found.")

db.close()

