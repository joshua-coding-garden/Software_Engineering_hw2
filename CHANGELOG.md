# SPA 重構與 Bug 修復紀錄

## 一、MPA → SPA 重構

### 原本的問題（MPA 三個痛點）

1. **換頁掉狀態**：`index.html` 設好的篩選、加入的暫存清單，或 `inquiry.html` 填到一半的表單，換頁就全部消失。
2. **風格與選單割裂**：Jack 藍、Merry 綠、後台灰三種 Header；導覽文字不一致（「產品展示」／「回商品首頁」、「後台管理」／「管理後台」），改選單要改 3 個 HTML。
3. **重複載入**：每次換頁都重新下載 CSS / JS，重新跑登入面板。

### 重構做法

| 項目 | 做法 |
|---|---|
| App Shell | 只留一份 `index.html`：Header、導覽列、User Panel、Footer 共用，`<main id="app">` 是唯一會換的區塊 |
| Router | `js/app.js` 用 History API（`pushState` + `popstate`），攔截 `data-link` 連結，只重畫主內容 |
| 路由 | `/products`（Jack）、`/inquiry`（Merry）、`/admin`（共用後台）；舊網址 `/inquiry.html`、`/admin.html` 301 導向新路由 |
| 重新整理 | 後端 `main.py` 對 SPA 路由一律回傳 `index.html`，直接開 `/admin` 或重新整理都不會 404 |
| 狀態保留 | `js/store.js` 集中保存登入者、篩選條件、暫存清單（sessionStorage）、填到一半的詢價表單 |
| 模組化 | 原本 4 支全域 JS 改成 ES Modules：`api.js`、`store.js`、`views/*.js` |
| 視覺統一 | 一套 CSS 變數（深藍＋琥珀），alert() 改成 Toast；手機版可用 |

## 二、Bug 修復

### Bug #1：詢價試算金額錯誤（字串串接）

- **現象**：詢價金額可能出現 `NT$ 1780150` 這種數字（`"1780" + 150` 被 JavaScript 當成字串相接）。
- **根因**：
  1. 表單欄位的值永遠是字串，前端只要漏掉一次 `Number()` 轉型，`+` 就會變成字串串接。
  2. 更根本的是：**後端直接把前端傳來的 `estimated_total` 存進資料庫**，沒有任何檢查。實測送 `"estimated_total": 999999` 也照收。
- **修復**：
  - 後端 `services/inquiry_service.py`：忽略前端的金額，用資料庫裡的定價重新計算 `單價 × 數量 + 150`。
  - 前端 `views/inquiry.js`：`calcTotal()` 先全部轉成數字再算，只負責試算給人看。
- **驗證**：P101 × 3 → 畫面與資料庫都是 NT$ 2,820；故意送字串 `"32900150"` → 後端存成正確的 65,950。

### Bug #2：已下架商品仍出現在前台與詢價選單

- **現象**：後台把商品下架後，前台還看得到、詢價選單還選得到，也能送出詢價單。
- **根因**：
  1. 後端 `create_inquiry` 只檢查商品「存在」，沒檢查「上架中」，下架商品仍可被詢價。
  2. 前端如果沿用舊的商品清單（換頁前就載入，或直接用 `?product=P201` 帶入），就不會反映下架。
- **修復**：
  - 後端：下架商品送詢價直接回 `400 產品已下架，無法詢價`。
  - 前端：每次進入產品頁／詢價頁都重新抓 `active_only=true`（`cache: "no-store"`）；`?product=` 帶入下架商品會提示並改選其他產品；暫存清單中已下架的商品自動移除。
- **驗證**：後台下架 P201 → 前台卡片、詢價選單、`/inquiry?product=P201` 都不再出現；API 直送回 400。

### 附帶修復

| 問題 | 修復 |
|---|---|
| 登入送 `{ account }`，後端要 `{ username }` → 422，無法登入 | `api.js` 改送 `username` |
| 使用者輸入直接塞進 `innerHTML`（備註寫 `<img onerror=...>` 會被執行，XSS） | 所有輸出經 `esc()` 跳脫 |
| 後台沒登入也能操作 | `/admin` 需管理員登入才顯示（畫面層） |
| 詢價狀態可以亂填 | 後端只接受 待處理／報價中／已回覆／已結案 |
| 價格排序若用字串比較，`32900` 會排在 `650` 前面 | 新增價格排序，一律用數字比較 |

## 三、部署調整（Vercel + Neon）

| 項目 | 做法 |
|---|---|
| 進入點 | `api/index.py` 匯入 `backend/app/main.py` 的 app，本機與雲端跑同一份程式 |
| 路由 | `vercel.json` 把所有路徑交給 FastAPI（API、SPA fallback、靜態檔） |
| 建表時機 | Serverless 不保證執行 lifespan → `db.py` 改成第一次用到資料庫時才執行 schema / seed（只跑一次） |
| 健康檢查 | `/api/health` 除了回報模式，還會真的查一次 `products` 確認 Neon 連得上 |
| 密鑰 | `.env` 不進 Git；`DATABASE_URL` 設在 Vercel 環境變數 |
