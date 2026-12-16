import { api, esc } from "./api.js";
import { store, setUser, onUserChange } from "./store.js";
import { renderProducts } from "./views/products.js";
import { renderInquiry } from "./views/inquiry.js";
import { renderAdmin } from "./views/admin.js";

// ───────── 路由表：網址 → 畫面 ─────────
const routes = {
  "/": renderProducts,
  "/products": renderProducts,
  "/inquiry": renderInquiry,
  "/admin": renderAdmin,
};
const titles = { "/inquiry": "客戶詢價", "/admin": "後台管理" };

const app = document.getElementById("app");
let renderToken = 0;

export async function navigate(url, { replace = false } = {}) {
  if (replace) history.replaceState(null, "", url);
  else history.pushState(null, "", url);
  await render();
}

async function render() {
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const view = routes[path] || renderNotFound;
  document.title = `${titles[path] || "產品展示"} · Aero 產品平台`;

  document.querySelectorAll(".shell-nav a").forEach((a) => {
    const active = a.dataset.route === path || (path === "/" && a.dataset.route === "/products");
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  // 快速連點兩個選單時，只讓「最後一次」的畫面寫進 #app，避免舊畫面晚到蓋掉新畫面
  const token = ++renderToken;
  const isCurrent = () => token === renderToken;
  app.innerHTML = '<p class="loading">載入中…</p>';
  try {
    await view(app, { params: new URLSearchParams(location.search), isCurrent });
  } catch (err) {
    if (isCurrent()) app.innerHTML = `<div class="notice notice-error">載入失敗：${esc(err.message)}</div>`;
  }
}

function renderNotFound(el) {
  el.innerHTML = `
    <section class="panel empty-state">
      <h1>找不到這個頁面</h1>
      <p><a href="/products" data-link>回到產品展示</a></p>
    </section>`;
}

// 攔截站內連結：不讓瀏覽器整頁重載，只換主內容區
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-link]");
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  if (a.getAttribute("href") !== location.pathname + location.search) navigate(a.getAttribute("href"));
});
// 瀏覽器「上一頁／下一頁」
window.addEventListener("popstate", render);

// ───────── User Panel（只有一份，所有畫面共用）─────────
function renderUserPanel() {
  const panel = document.getElementById("user-panel");
  if (store.user) {
    panel.innerHTML = `
      <span class="who"><strong>${esc(store.user.display_name)}</strong>
        <span class="role-tag">${store.user.role === "admin" ? "管理員" : "客戶"}</span></span>
      <button type="button" class="btn btn-ghost" id="btn-logout">登出</button>`;
    panel.querySelector("#btn-logout").addEventListener("click", () => {
      setUser(null);
      toast("已登出");
    });
  } else {
    panel.innerHTML = `
      <form id="login-form" class="login-form">
        <input type="text" name="username" placeholder="帳號" autocomplete="username" required aria-label="帳號" />
        <input type="password" name="password" placeholder="密碼" autocomplete="current-password" required aria-label="密碼" />
        <button type="submit" class="btn btn-light">登入</button>
      </form>`;
    panel.querySelector("#login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const user = await api.login(fd.get("username").trim(), fd.get("password"));
        setUser(user);
        toast(`歡迎，${user.display_name}`);
      } catch (err) {
        toast(`登入失敗：${err.message}`, "error");
      }
    });
  }
}

onUserChange(() => {
  renderUserPanel();
  // 登入／登出後，目前畫面可能要變（例如後台需要管理員），所以重畫一次
  render();
});

// ───────── Toast 提示（取代 alert，不會卡住畫面）─────────
let toastTimer;
export function toast(message, type = "ok") {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.className = `toast show toast-${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = "toast"), 2600);
}

async function showDbMode() {
  try {
    const h = await api.health();
    document.getElementById("db-mode").textContent =
      h.database_mode === "postgresql" ? "資料庫：PostgreSQL（Neon）" : "資料庫：記憶體暫存模式";
  } catch {
    /* 健康檢查失敗不影響主畫面 */
  }
}

renderUserPanel();
render();
showDbMode();
