from typing import List, Optional
from app.db import USE_POSTGRES, MEMORY_STORE, get_db_connection


def fetch_products(active_only: bool = False) -> List[dict]:
    if USE_POSTGRES:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                if active_only:
                    cur.execute(
                        "SELECT id, name, category, price, specs, image_url, is_active "
                        "FROM products WHERE is_active = TRUE ORDER BY id"
                    )
                else:
                    cur.execute(
                        "SELECT id, name, category, price, specs, image_url, is_active "
                        "FROM products ORDER BY id"
                    )
                return list(cur.fetchall())

    items = MEMORY_STORE["products"]
    if active_only:
        return [p for p in items if p["is_active"]]
    return list(items)


def fetch_product_by_id(product_id: str) -> Optional[dict]:
    if USE_POSTGRES:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id, name, category, price, specs, image_url, is_active "
                    "FROM products WHERE id = %s",
                    (product_id,),
                )
                return cur.fetchone()

    for p in MEMORY_STORE["products"]:
        if p["id"] == product_id:
            return p
    return None


def update_product(product_id: str, price: Optional[int], is_active: Optional[bool]) -> Optional[dict]:
    if USE_POSTGRES:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE products
                    SET price = COALESCE(%s, price),
                        is_active = COALESCE(%s, is_active),
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = %s
                    RETURNING id, name, category, price, specs, image_url, is_active
                    """,
                    (price, is_active, product_id),
                )
                return cur.fetchone()

    for p in MEMORY_STORE["products"]:
        if p["id"] == product_id:
            if price is not None:
                p["price"] = price
            if is_active is not None:
                p["is_active"] = is_active
            return p
    return None
