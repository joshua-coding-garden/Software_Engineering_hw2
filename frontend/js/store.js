// 前端共用狀態：SPA 換頁不會重新載入 JS，所以這裡的資料在切換畫面時都還在
// （MPA 時代一換頁，篩選條件、暫存清單、填到一半的表單全部消失）

const DRAFT_KEY = "aero_draft";
const USER_KEY = "aero_user";

function load(key, storage, fallback) {
  try {
    return JSON.parse(storage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export const store = {
  user: load(USER_KEY, localStorage, null),
  // 暫存清單存在 sessionStorage：重新整理還在，關掉分頁才清空
  draft: load(DRAFT_KEY, sessionStorage, []),
  // 產品頁的篩選條件
  filters: { category: "全部", keyword: "", sort: "id" },
  // 詢價表單填到一半的內容（切去別頁再回來不會不見）
  inquiryForm: { customer_name: "", company: "", email: "", product_id: "", quantity: 2, notes: "" },
};

const listeners = new Set();
export function onUserChange(fn) {
  listeners.add(fn);
}

export function setUser(user) {
  store.user = user;
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
  listeners.forEach((fn) => fn(user));
}

export function isAdmin() {
  return store.user?.role === "admin";
}

export function saveDraft() {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(store.draft));
}
