// 所有跟後端溝通的地方集中在這裡：網址、錯誤處理只要改一個地方
const API_BASE = "";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    cache: "no-store", // 不吃瀏覽器快取：後台改了上下架，前台下一次抓就是最新的
    ...options,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* 沒有內容的回應 */
  }
  if (!res.ok) {
    // FastAPI 的錯誤格式：detail 可能是字串，也可能是驗證錯誤的陣列
    const detail = data?.detail;
    const msg = Array.isArray(detail)
      ? detail.map((d) => `${d.loc?.slice(-1)[0]}：${d.msg}`).join("；")
      : detail || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

export const api = {
  health: () => request("/api/health"),
  products: ({ activeOnly = false, category, keyword } = {}) => {
    const params = new URLSearchParams();
    if (activeOnly) params.set("active_only", "true");
    if (category && category !== "全部") params.set("category", category);
    if (keyword) params.set("keyword", keyword);
    const qs = params.toString();
    return request(`/api/products${qs ? `?${qs}` : ""}`);
  },
  updateProduct: (id, body) =>
    request(`/api/products/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) }),
  inquiries: () => request("/api/inquiries"),
  createInquiry: (body) => request("/api/inquiries", { method: "POST", body: JSON.stringify(body) }),
  replyInquiry: (id, body) =>
    request(`/api/inquiries/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  // [登入 BUG 修復] 原本送 { account, password }，後端 LoginRequest 要的是 username → 422
  login: (username, password) =>
    request("/api/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
};

// 把使用者輸入的文字塞進 innerHTML 前一定要跳脫，
// 不然有人在詢價備註寫 <script>，所有看到列表的人都會被執行（XSS）
export function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

export function money(n) {
  return `NT$ ${Number(n).toLocaleString("zh-TW")}`;
}
