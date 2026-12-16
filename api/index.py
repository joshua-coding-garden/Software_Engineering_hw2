"""
Vercel Serverless 進入點。

Vercel 會把 api/ 底下的 .py 檔當成一支函式；這裡只是把 backend/ 加進匯入路徑，
再把原本的 FastAPI app 交給 Vercel。所以本機用 uvicorn 跑、雲端用 Vercel 跑，
執行的是「同一份」程式碼，不用維護兩套。
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app.main import app  # noqa: E402,F401
