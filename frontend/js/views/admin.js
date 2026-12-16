import { api, esc, money } from "../api.js";
import { isAdmin } from "../store.js";
import { toast } from "../app.js";

const STATUSES = ["待處理", "報價中", "已回覆", "已結案"];

export async function renderAdmin(el, { isCurrent }) {
  // 後台只給管理員（jack / merry）。
  // 注意：這是畫面層的限制，課堂範例的後端 API 沒有權杖驗證，正式上線要再補
  if (!isAdmin()) {
    el.innerHTML = `
      <section class="page-head">
        <p class="eyebrow">Admin</p>
        <h1>後台管理</h1>
      </section>
      <section class="panel empty-state">
        <p>後台僅限管理員使用，請先從右上角以 <strong>jack</strong> 或 <strong>merry</strong> 帳號登入。</p>
      </section>`;
    return;
  }

  const [products, inquiries] = await Promise.all([api.products(), api.inquiries()]);
  if (!isCurrent()) return;

  el.innerHTML = `
    <section class="page-head">
      <p class="eyebrow">Admin</p>
      <h1>後台管理</h1>
      <p class="lead">調整定價與上下架、回覆客戶詢價。儲存後立即生效。</p>
    </section>

    <section class="panel">
      <h2>商品定價與上下架</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>編號</th><th>產品名稱</th><th>分類</th><th>狀態</th><th>定價 (NT$)</th><th class="t-right">操作</th></tr></thead>
          <tbody>
            ${products
              .map(
                (p) => `
              <tr class="${p.is_active ? "" : "row-off"}">
                <td class="mono">${esc(p.id)}</td>
                <td>${esc(p.name)}</td>
                <td>${esc(p.category)}</td>
                <td>${p.is_active ? '<span class="badge badge-on">上架中</span>' : '<span class="badge badge-off">已下架</span>'}</td>
                <td><input type="number" class="price-input" id="price-${esc(p.id)}" value="${Number(p.price)}" min="0" step="1" aria-label="${esc(p.name)} 定價" /></td>
                <td class="t-right nowrap">
                  <button type="button" class="btn btn-ghost" data-price="${esc(p.id)}">更新定價</button>
                  <button type="button" class="btn ${p.is_active ? "btn-danger" : "btn-primary"}" data-toggle="${esc(p.id)}" data-next="${!p.is_active}">
                    ${p.is_active ? "下架" : "重新上架"}</button>
                </td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <h2>客戶詢價單</h2>
      ${
        inquiries.length
          ? `<div class="table-wrap"><table>
          <thead><tr><th>單號</th><th>客戶／單位</th><th>產品／數量</th><th class="t-right">預估總金額</th><th>狀態</th><th>回覆內容</th><th></th></tr></thead>
          <tbody>
            ${inquiries
              .map(
                (r) => `
              <tr>
                <td class="mono">#${r.id}</td>
                <td>${esc(r.customer_name)}<br><span class="muted small">${esc(r.company)}</span><br><span class="muted small">${esc(r.email)}</span></td>
                <td>${esc(r.product_name)}<br><span class="muted small">數量 ${Number(r.quantity).toLocaleString("zh-TW")}</span>
                  ${r.notes ? `<br><span class="muted small">備註：${esc(r.notes)}</span>` : ""}</td>
                <td class="t-right mono">${money(r.estimated_total)}</td>
                <td><select id="status-${r.id}" aria-label="#${r.id} 狀態">
                  ${STATUSES.map((s) => `<option ${s === r.status ? "selected" : ""}>${s}</option>`).join("")}
                </select></td>
                <td><textarea id="reply-${r.id}" rows="2" maxlength="1000" aria-label="#${r.id} 回覆">${esc(r.admin_reply)}</textarea></td>
                <td><button type="button" class="btn btn-primary" data-reply="${r.id}">儲存</button></td>
              </tr>`
              )
              .join("")}
          </tbody></table></div>`
          : '<p class="muted">目前沒有詢價單。</p>'
      }
    </section>`;

  const rerender = () => renderAdmin(el, { isCurrent });

  el.querySelectorAll("[data-price]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const id = btn.dataset.price;
      const price = Number(el.querySelector(`#price-${CSS.escape(id)}`).value);
      if (!Number.isInteger(price) || price < 0) return toast("定價必須是 0 以上的整數", "error");
      try {
        await api.updateProduct(id, { price });
        toast(`${id} 定價已更新為 ${money(price)}`);
        rerender();
      } catch (err) {
        toast(`更新失敗：${err.message}`, "error");
      }
    })
  );

  el.querySelectorAll("[data-toggle]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const id = btn.dataset.toggle;
      const next = btn.dataset.next === "true";
      try {
        await api.updateProduct(id, { is_active: next });
        toast(`${id} 已${next ? "重新上架" : "下架"}`);
        rerender();
      } catch (err) {
        toast(`切換失敗：${err.message}`, "error");
      }
    })
  );

  el.querySelectorAll("[data-reply]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const id = btn.dataset.reply;
      try {
        await api.replyInquiry(id, {
          status: el.querySelector(`#status-${id}`).value,
          admin_reply: el.querySelector(`#reply-${id}`).value.trim(),
        });
        toast(`詢價單 #${id} 已更新`);
        rerender();
      } catch (err) {
        toast(`更新失敗：${err.message}`, "error");
      }
    })
  );
}
