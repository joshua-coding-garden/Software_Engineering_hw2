import { api, esc, money } from "../api.js";
import { store, saveDraft } from "../store.js";
import { toast } from "../app.js";

const CATEGORIES = ["全部", "輸入裝置", "簡報配件", "儲存裝置", "音訊裝置", "電腦主機"];

export async function renderProducts(el, { isCurrent }) {
  const f = store.filters;
  el.innerHTML = `
    <section class="page-head">
      <p class="eyebrow">Aero Series · 2026 新品</p>
      <h1>產品展示</h1>
      <p class="lead">挑選需要的產品加入暫存清單，再一次送出詢價。</p>
    </section>

    <div class="layout-split">
      <section class="panel">
        <form class="filter-row" id="filter-form" role="search">
          <div class="chips" role="group" aria-label="分類">
            ${CATEGORIES.map(
              (c) => `<button type="button" class="chip ${c === f.category ? "is-on" : ""}" data-cat="${esc(c)}"
                aria-pressed="${c === f.category}">${esc(c)}</button>`
            ).join("")}
          </div>
          <div class="filter-tools">
            <input type="search" id="keyword" value="${esc(f.keyword)}" placeholder="搜尋名稱、規格或編號" aria-label="關鍵字" />
            <select id="sort" aria-label="排序">
              <option value="id" ${f.sort === "id" ? "selected" : ""}>依編號</option>
              <option value="price-asc" ${f.sort === "price-asc" ? "selected" : ""}>價格：低 → 高</option>
              <option value="price-desc" ${f.sort === "price-desc" ? "selected" : ""}>價格：高 → 低</option>
            </select>
          </div>
        </form>
        <div id="product-grid" class="product-grid"><p class="loading">載入中…</p></div>
      </section>

      <aside class="panel draft-panel" aria-labelledby="draft-title">
        <h2 id="draft-title">詢價暫存清單</h2>
        <div id="draft-list"></div>
      </aside>
    </div>`;

  const grid = el.querySelector("#product-grid");

  async function loadGrid() {
    // [BUG #2 修復] 每次進到這個畫面都「重新」跟後端要上架中的產品，不用舊的快取，
    // 所以後台剛下架的產品，回到前台就不會再出現
    const products = await api.products({ activeOnly: true, category: f.category, keyword: f.keyword });
    if (!isCurrent()) return;
    // 價格排序一定要用「數字」比較：如果用字串比，"32900" 會排在 "650" 前面（因為 3 < 6）
    const sorted = [...products].sort((a, b) =>
      f.sort === "price-asc" ? Number(a.price) - Number(b.price)
      : f.sort === "price-desc" ? Number(b.price) - Number(a.price)
      : a.id.localeCompare(b.id)
    );
    // 已下架的產品也要從暫存清單移除
    const activeIds = new Set((await api.products({ activeOnly: true })).map((p) => p.id));
    if (!isCurrent()) return;
    const before = store.draft.length;
    store.draft = store.draft.filter((d) => activeIds.has(d.id));
    if (store.draft.length !== before) {
      saveDraft();
      toast("暫存清單中有產品已下架，已自動移除", "warn");
    }
    renderDraft();

    if (!sorted.length) {
      grid.innerHTML = '<p class="empty-state">找不到符合條件的產品。</p>';
      return;
    }
    grid.innerHTML = sorted
      .map(
        (p) => `
        <article class="product-card">
          <div class="product-media"><img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy" /></div>
          <div class="product-body">
            <p class="product-meta">${esc(p.id)} · ${esc(p.category)}</p>
            <h3>${esc(p.name)}</h3>
            <p class="product-specs">${esc(p.specs)}</p>
            <div class="product-foot">
              <span class="price">${money(p.price)}</span>
              <div class="product-actions">
                <button type="button" class="btn btn-ghost" data-add="${esc(p.id)}">加入暫存</button>
                <a class="btn btn-primary" href="/inquiry?product=${encodeURIComponent(p.id)}" data-link>立即詢價</a>
              </div>
            </div>
          </div>
        </article>`
      )
      .join("");
    grid.querySelectorAll("[data-add]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const p = sorted.find((x) => x.id === btn.dataset.add);
        const exist = store.draft.find((d) => d.id === p.id);
        if (exist) exist.qty += 1;
        else store.draft.push({ id: p.id, name: p.name, price: Number(p.price), qty: 1 });
        saveDraft();
        renderDraft();
        toast(`已加入：${p.name}`);
      })
    );
  }

  function renderDraft() {
    const box = el.querySelector("#draft-list");
    if (!box) return;
    if (!store.draft.length) {
      box.innerHTML = '<p class="muted">尚未加入任何產品。</p>';
      return;
    }
    const total = store.draft.reduce((s, d) => s + Number(d.price) * Number(d.qty), 0);
    box.innerHTML = `
      <ul class="draft-items">
        ${store.draft
          .map(
            (d) => `
          <li>
            <div><strong>${esc(d.name)}</strong><span class="muted">${esc(d.id)} · ${money(d.price)} × ${d.qty}</span></div>
            <div class="draft-ops">
              <a href="/inquiry?product=${encodeURIComponent(d.id)}&qty=${d.qty}" data-link class="link">詢價</a>
              <button type="button" class="icon-btn" data-remove="${esc(d.id)}" aria-label="移除 ${esc(d.name)}">✕</button>
            </div>
          </li>`
          )
          .join("")}
      </ul>
      <p class="draft-total">小計（未含運）<span>${money(total)}</span></p>`;
    box.querySelectorAll("[data-remove]").forEach((b) =>
      b.addEventListener("click", () => {
        store.draft = store.draft.filter((d) => d.id !== b.dataset.remove);
        saveDraft();
        renderDraft();
      })
    );
  }

  el.querySelectorAll(".chip").forEach((chip) =>
    chip.addEventListener("click", () => {
      f.category = chip.dataset.cat;
      el.querySelectorAll(".chip").forEach((c) => {
        c.classList.toggle("is-on", c === chip);
        c.setAttribute("aria-pressed", c === chip);
      });
      loadGrid();
    })
  );
  let typing;
  el.querySelector("#keyword").addEventListener("input", (e) => {
    f.keyword = e.target.value.trim();
    clearTimeout(typing);
    typing = setTimeout(loadGrid, 250); // 打字停 0.25 秒才查，不會每按一個鍵就打一次 API
  });
  el.querySelector("#sort").addEventListener("change", (e) => {
    f.sort = e.target.value;
    loadGrid();
  });
  el.querySelector("#filter-form").addEventListener("submit", (e) => e.preventDefault());

  renderDraft();
  await loadGrid();
}

