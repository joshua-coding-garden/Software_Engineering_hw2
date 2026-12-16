# Aero 產品平台（SPA 重構版）

Jack（產品展示）與 Merry（客戶詢價＋共用後台）的合併平台。
由 Week13 課堂範例 2 的 MPA 初始版重構為 **共用 App Shell 的 SPA**，修復前後端 Bug，串接 Neon PostgreSQL 並部署到 Vercel。

- 修改紀錄：[CHANGELOG.md](CHANGELOG.md)（SPA 重構＋Bug 修復）

## 技術架構

| 層 | 技術 | 說明 |
|---|---|---|
| Frontend | 原生 HTML / CSS / JavaScript（ES Modules） | 單一 `index.html` App Shell + History API Router，無 Build Step |
| Backend | Python / FastAPI | `Router → Service → Repository` 分層 |
| Database | PostgreSQL（Neon） | 讀取 `DATABASE_URL`；未設定時自動降級記憶體暫存模式 |
| Deploy | Vercel（Python Serverless Function） | `api/index.py` 匯入同一個 FastAPI app |

```
aero-platform/
├── api/index.py              Vercel 進入點（匯入 backend 的 app）
├── vercel.json               所有路徑交給 FastAPI 處理
├── backend/app/
│   ├── main.py               API + SPA 路由 fallback + 靜態檔
│   ├── db.py                 雙模式（PostgreSQL / 記憶體）＋延遲初始化
│   ├── routers/              auth · products · inquiries
│   ├── services/             商業邏輯（詢價金額由後端計算、擋下架商品）
│   └── repositories/         SQL 存取
├── database/                 schema.sql · seed.sql
└── frontend/
    ├── index.html            App Shell（Header / 導覽 / User Panel）
    ├── css/style.css
    └── js/
        ├── app.js            Router、User Panel、Toast
        ├── api.js            fetch 封裝、HTML 跳脫
        ├── store.js          跨畫面共用狀態（登入者、暫存清單、篩選、表單）
        └── views/            products · inquiry · admin
```

## 本機啟動

```powershell
pip install -r requirements.txt
copy .env.example .env      # 填入 Neon 的 DATABASE_URL（不填就用記憶體模式）
uvicorn api.index:app --reload --port 8000
```

開啟 <http://127.0.0.1:8000>。`/products`、`/inquiry`、`/admin` 直接開或重新整理都可以。

預設帳號：`jack` / `aero123`、`merry` / `aero123`（管理員）、`guest` / `guest123`（客戶）

## API

| Method | Endpoint | 功能 |
|---|---|---|
| GET | `/api/products?active_only=&category=&keyword=` | 查詢與篩選商品 |
| PATCH | `/api/products/{id}` | 調整定價與上下架 |
| GET | `/api/inquiries` | 詢價單清單 |
| POST | `/api/inquiries` | 送出詢價單（總金額由後端計算） |
| PATCH | `/api/inquiries/{id}` | 更新狀態與回覆 |
| POST | `/api/auth/login` | 共用帳號登入 |
| GET | `/api/health` | 資料庫模式與連線檢查 |

## 部署到 Vercel

1. Push 到 GitHub（`.env` 已在 `.gitignore`，不會上傳）
2. Vercel → Add New Project → Import 這個 Repository（Framework 選 Other，其餘預設）
3. Storage → 建立／連結 **Neon** 資料庫，或在 Settings → Environment Variables 手動加入 `DATABASE_URL`
4. Deploy；開啟 `https://<專案>.vercel.app/api/health` 確認 `"database_mode": "postgresql"`

## 已知限制

- 後台權限只在前端畫面檢查（課堂範例的後端沒有權杖驗證），正式上線需加上 JWT / Session 驗證。
- 密碼以明碼存放（沿用課堂範例），正式環境應改為雜湊。
