from datetime import datetime
from typing import List, Optional
from app.db import USE_POSTGRES, MEMORY_STORE, get_db_connection


def fetch_inquiries() -> List[dict]:
    if USE_POSTGRES:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT i.id, i.customer_name, i.company, i.email,
                           i.product_id, p.name AS product_name,
                           i.quantity, i.estimated_total, i.notes,
                           i.status, i.admin_reply,
                           TO_CHAR(i.created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at
                    FROM inquiries i
                    LEFT JOIN products p ON p.id = i.product_id
                    ORDER BY i.id DESC
                    """
                )
                return list(cur.fetchall())

    return list(reversed(MEMORY_STORE["inquiries"]))


def insert_inquiry(data: dict) -> dict:
    if USE_POSTGRES:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO inquiries
                        (customer_name, company, email, product_id, quantity, estimated_total, notes)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    RETURNING id, customer_name, company, email, product_id,
                              quantity, estimated_total, notes, status, admin_reply,
                              TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at
                    """,
                    (
                        data["customer_name"],
                        data["company"],
                        data["email"],
                        data["product_id"],
                        data["quantity"],
                        data["estimated_total"],
                        data["notes"],
                    ),
                )
                row = cur.fetchone()
                cur.execute("SELECT name FROM products WHERE id = %s", (data["product_id"],))
                prod = cur.fetchone()
                row["product_name"] = prod["name"] if prod else data["product_id"]
                return row

    product_name = data["product_id"]
    for p in MEMORY_STORE["products"]:
        if p["id"] == data["product_id"]:
            product_name = p["name"]
            break

    new_row = {
        "id": MEMORY_STORE["next_inquiry_id"],
        "customer_name": data["customer_name"],
        "company": data["company"],
        "email": data["email"],
        "product_id": data["product_id"],
        "product_name": product_name,
        "quantity": data["quantity"],
        "estimated_total": data["estimated_total"],
        "notes": data["notes"],
        "status": "待處理",
        "admin_reply": "",
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }
    MEMORY_STORE["next_inquiry_id"] += 1
    MEMORY_STORE["inquiries"].append(new_row)
    return new_row


def update_inquiry_reply(inquiry_id: int, status: str, admin_reply: str) -> Optional[dict]:
    if USE_POSTGRES:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE inquiries
                    SET status = %s, admin_reply = %s
                    WHERE id = %s
                    RETURNING id, customer_name, company, email, product_id,
                              quantity, estimated_total, notes, status, admin_reply,
                              TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at
                    """,
                    (status, admin_reply, inquiry_id),
                )
                row = cur.fetchone()
                if not row:
                    return None
                cur.execute("SELECT name FROM products WHERE id = %s", (row["product_id"],))
                prod = cur.fetchone()
                row["product_name"] = prod["name"] if prod else row["product_id"]
                return row

    for row in MEMORY_STORE["inquiries"]:
        if row["id"] == inquiry_id:
            row["status"] = status
            row["admin_reply"] = admin_reply
            return row
    return None
