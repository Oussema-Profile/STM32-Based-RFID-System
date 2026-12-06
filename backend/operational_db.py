import os
import sqlite3
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent

_db_setting = os.getenv("STM32_OPERATIONAL_DB_PATH")

if _db_setting:
    STM32_DB_PATH = Path(_db_setting).expanduser()
    if not STM32_DB_PATH.is_absolute():
        STM32_DB_PATH = PROJECT_ROOT / STM32_DB_PATH
    STM32_DB_PATH = STM32_DB_PATH.resolve()
else:
    STM32_DB_PATH = None


def get_operational_db():
    if STM32_DB_PATH is None:
        raise RuntimeError(
            "STM32_OPERATIONAL_DB_PATH is not configured in the environment."
        )

    if not STM32_DB_PATH.is_file():
        raise RuntimeError(
            f"STM32 operational database not found: {STM32_DB_PATH}"
        )

    connection = sqlite3.connect(
        f"{STM32_DB_PATH.as_uri()}?mode=ro",
        uri=True,
        timeout=5,
        check_same_thread=False,
    )
    connection.row_factory = sqlite3.Row

    try:
        yield connection
    finally:
        connection.close()
