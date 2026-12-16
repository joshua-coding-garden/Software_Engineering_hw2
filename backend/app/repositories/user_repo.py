from typing import Optional
from app.db import USE_POSTGRES, MEMORY_STORE, get_db_connection


def find_user(username: str, password: str) -> Optional[dict]:
    if USE_POSTGRES:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT username, display_name, role "
                    "FROM users WHERE username = %s AND password_plain = %s",
                    (username, password),
                )
                return cur.fetchone()

    for u in MEMORY_STORE["users"]:
        if u["username"] == username and u["password_plain"] == password:
            return {
                "username": u["username"],
                "display_name": u["display_name"],
                "role": u["role"],
            }
    return None
