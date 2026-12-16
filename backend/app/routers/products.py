from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from app.models import ProductOut, ProductUpdate
from app.services import product_service

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("", response_model=List[ProductOut])
def get_products(
    active_only: bool = Query(default=False),
    category: Optional[str] = Query(default=None),
    keyword: Optional[str] = Query(default=None),
):
    return product_service.list_products(
        active_only=active_only,
        category=category,
        keyword=keyword,
    )


@router.patch("/{product_id}", response_model=ProductOut)
def patch_product(product_id: str, payload: ProductUpdate):
    updated = product_service.edit_product(
        product_id=product_id,
        price=payload.price,
        is_active=payload.is_active,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="找不到該產品")
    return updated
