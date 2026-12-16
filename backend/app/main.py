import mimetypes
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.db import USE_POSTGRES, get_db_connection, init_database
from app.routers import auth, inquiries, products

# Vercel 的 Python 3.12 環境不認得 .webp，會把圖片標成 application/octet-stream，
# 所以手動告訴它 .webp 是圖片
mimetypes.add_type("image/webp", ".webp")

ROOT_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIR = ROOT_DIR / "frontend"
INDEX_HTML = FRONTEND_DIR / "index.html"

# SPA 的前端路由：這些網址在伺服器上沒有對應的檔案，
# 但使用者「重新整理」或直接貼網址時，瀏覽器會向伺服器要這個路徑，
# 所以一律回傳同一份 index.html，再由前端 router 決定要顯示哪個畫面
SPA_ROUTES = ["/", "/products", "/inquiry", "/admin"]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_database()
    yield


app = FastAPI(
    title="Aero 產品平台 API",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products.router)
app.include_router(inquiries.router)
app.include_router(auth.router)


@app.get("/api/health")
def health():
    result = {
        "status": "ok",
        "database_mode": "postgresql" if USE_POSTGRES else "memory_fallback",
    }
    if USE_POSTGRES:
        # 不只看有沒有設定 DATABASE_URL，還真的連一次，確認 Neon 連得上
        try:
            with get_db_connection() as conn, conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) AS n FROM products")
                result["products_in_db"] = cur.fetchone()["n"]
        except Exception as exc:  # noqa: BLE001
            result["status"] = "error"
            result["detail"] = type(exc).__name__
    return result


def spa_index():
    # no-cache：部署新版後，使用者重新整理就會拿到新的 index.html，不會卡在舊版
    return FileResponse(INDEX_HTML, headers={"Cache-Control": "no-cache"})


for _path in SPA_ROUTES:
    app.add_api_route(_path, spa_index, methods=["GET"], include_in_schema=False)


# 舊版 MPA 的網址（別人可能已經存成書籤）導向新的 SPA 路由
@app.get("/inquiry.html", include_in_schema=False)
def legacy_inquiry():
    return RedirectResponse(url="/inquiry", status_code=301)


@app.get("/admin.html", include_in_schema=False)
def legacy_admin():
    return RedirectResponse(url="/admin", status_code=301)


app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
