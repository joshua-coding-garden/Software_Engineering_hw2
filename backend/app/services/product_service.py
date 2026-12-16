from typing import List, Optional
from app.repositories import product_repo


def list_products(active_only: bool = False, category: Optional[str] = None, keyword: Optional[str] = None) -> List[dict]:
    products = product_repo.fetch_products(active_only=active_only)

    if category and category != "全部":
        products = [p for p in products if p["category"] == category]

    if keyword:
        kw = keyword.strip().lower()
        products = [
            p for p in products
            if kw in p["name"].lower() or kw in p["specs"].lower() or kw in p["id"].lower()
        ]

    return products


def edit_product(product_id: str, price: Optional[int], is_active: Optional[bool]) -> Optional[dict]:
    return product_repo.update_product(product_id, price=price, is_active=is_active)
