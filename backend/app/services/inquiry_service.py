from typing import List, Optional
from app.repositories import inquiry_repo, product_repo

# 固定物流處理費（前端試算也顯示同一個數字，但「真正存進資料庫的金額」以後端算的為準）
SHIPPING_FEE = 150
ALLOWED_STATUS = ("待處理", "報價中", "已回覆", "已結案")


def calc_estimated_total(unit_price: int, quantity: int) -> int:
    # 強制轉 int 再相乘：因為只要有一邊是字串，JS 的 + 就會變成「字串串接」
    # （例如 "890" + 150 → "890150"），後端自己算就不會被前端的型別錯誤影響
    return int(unit_price) * int(quantity) + SHIPPING_FEE


def list_inquiries() -> List[dict]:
    return inquiry_repo.fetch_inquiries()


def create_inquiry(payload: dict) -> dict:
    product = product_repo.fetch_product_by_id(payload["product_id"])
    if not product:
        raise ValueError(f"找不到產品編號 {payload['product_id']}")
    # [BUG #2 修復] 已下架商品不能再被詢價：
    # 前台頁面可能是下架前就打開的（或直接打 API），所以後端一定要再擋一次
    if not product["is_active"]:
        raise ValueError(f"產品 {payload['product_id']} 已下架，無法詢價")

    # [BUG #1 修復] 不再相信前端傳來的 estimated_total，一律用資料庫的定價重新計算
    data = dict(payload)
    data["estimated_total"] = calc_estimated_total(product["price"], payload["quantity"])
    return inquiry_repo.insert_inquiry(data)


def reply_inquiry(inquiry_id: int, status: str, admin_reply: str) -> Optional[dict]:
    if status not in ALLOWED_STATUS:
        raise ValueError(f"狀態必須是 {'、'.join(ALLOWED_STATUS)} 其中之一")
    return inquiry_repo.update_inquiry_reply(inquiry_id, status=status, admin_reply=admin_reply)
