import os
from contextlib import contextmanager
from pathlib import Path
from dotenv import load_dotenv
import psycopg
from psycopg.rows import dict_row

ROOT_DIR = Path(__file__).resolve().parents[2]
load_dotenv(ROOT_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
USE_POSTGRES = bool(DATABASE_URL)

# Fallback in-memory data ONLY when DATABASE_URL is not configured yet
MEMORY_STORE = {
    "users": [
        {"id": 1, "username": "jack", "display_name": "Jack (產品企劃)", "role": "admin", "password_plain": "aero123"},
        {"id": 2, "username": "merry", "display_name": "Merry (業務窗口)", "role": "admin", "password_plain": "aero123"},
        {"id": 3, "username": "guest", "display_name": "訪客客戶", "role": "customer", "password_plain": "guest123"},
    ],
    "products": [
        {
            "id": "P101",
            "name": "Aero 靜音無線滑鼠",
            "category": "輸入裝置",
            "price": 890,
            "specs": "雙模連線、靜音微動開關、1600 DPI",
            "image_url": "/assets/images/aero-mouse.webp",
            "is_active": True,
        },
        {
            "id": "P102",
            "name": "多功能雷射簡報筆",
            "category": "簡報配件",
            "price": 1290,
            "specs": "紅光雷射、翻頁與音量控制、USB-C 充電",
            "image_url": "/assets/images/aero-presenter.webp",
            "is_active": True,
        },
        {
            "id": "P201",
            "name": "Aero 高速隨身碟 128GB",
            "category": "儲存裝置",
            "price": 690,
            "specs": "USB 3.2 Gen2、鋁合金散熱機身",
            "image_url": "/assets/images/aero-usb.webp",
            "is_active": True,
        },
        {
            "id": "P301",
            "name": "旗艦降噪無線耳機",
            "category": "音訊裝置",
            "price": 3990,
            "specs": "主動式降噪 ANC、30 小時續航、藍牙 5.3",
            "image_url": "/assets/images/aero-headphones.webp",
            "is_active": True,
        },
        {
            "id": "P401",
            "name": "極輕薄商務筆電",
            "category": "電腦主機",
            "price": 32900,
            "specs": "極窄邊框螢幕、原廠保護套、1.1kg 羽量機身",
            "image_url": "/assets/images/aero-laptop.webp",
            "is_active": True,
        },
    ],
    "inquiries": [
        {
            "id": 1,
            "customer_name": "林小明",
            "company": "星辰科技股份有限公司",
            "email": "ming@star-tech.example.com",
            "product_id": "P101",
            "product_name": "Aero 靜音無線滑鼠",
            "quantity": 20,
            "estimated_total": 17950,
            "notes": "希望下週五前能提供大量採購報價單",
            "status": "待處理",
            "admin_reply": "",
            "created_at": "2026-12-03 10:15:00",
        },
        {
            "id": 2,
            "customer_name": "陳雅婷",
            "company": "國立暨南國際大學資工系",
            "email": "yating@ncnu.example.edu.tw",
            "product_id": "P102",
            "product_name": "多功能雷射簡報筆",
            "quantity": 5,
            "estimated_total": 6600,
            "notes": "系辦研討會簡報使用",
            "status": "已回覆",
            "admin_reply": "已寄出教育專案 9 折報價單，請查收信箱。",
            "created_at": "2026-12-03 14:30:00",
        },
    ],
    "next_inquiry_id": 3,
}


_initialized = False


@contextmanager
def get_db_connection():
    # 部署到 Vercel 時是 Serverless：每個執行個體「冷啟動」都是全新的，
    # 不保證會跑 FastAPI 的 lifespan，所以改成「第一次要用資料庫時」再確保表格存在
    if not _initialized:
        init_database()
    conn = psycopg.connect(DATABASE_URL, row_factory=dict_row, connect_timeout=10)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_database():
    """Initialize PostgreSQL tables and seed data if DATABASE_URL is configured."""
    if not USE_POSTGRES:
        print("[WARN] 未設定 DATABASE_URL，目前使用記憶體暫存模式。")
        print("       請複製 .env.example 為 .env 並填入 PostgreSQL / Neon 連線字串。")
        return

    global _initialized
    if _initialized:
        return
    # 先把旗標設成 True，避免下面的 get_db_connection() 又回頭呼叫 init_database() 變成無限遞迴
    _initialized = True
    schema_sql = (ROOT_DIR / "database" / "schema.sql").read_text(encoding="utf-8")
    seed_sql = (ROOT_DIR / "database" / "seed.sql").read_text(encoding="utf-8")
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(schema_sql)
                cur.execute(seed_sql)
    except Exception:
        _initialized = False  # 失敗就下次再試，不要卡在「以為初始化過了」
        raise
    print("[OK] PostgreSQL / Neon 資料庫初始化完成。")
