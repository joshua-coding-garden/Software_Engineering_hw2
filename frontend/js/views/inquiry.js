import { api, esc, money } from "../api.js";
import { store } from "../store.js";
import { toast } from "../app.js";

const SHIPPING_FEE = 150; // 跟後端 inquiry_service.SHIPPING_FEE 一致；正式金額以後端計算為準

// [BUG #1 修復] 試算一律轉成「數字」再算。
// input 的 value 永遠是字串，"2" * 890 剛好會自動轉型，但 "1780" + 150 會變成 "1780150"（字串串接）
export function calcTotal(unitPrice, qty) {
  const price = Number(unitPrice);
  const quantity = Math.max(1, Math.floor(Number(qty) || 1));
  return price * quantity + SHIPPING_FEE;
}

export async function renderInquiry(el, { params, isCurrent }) {
  const form = store.inquiryForm;

  // [BUG #2 修復] 選單只放「上架中」的產品，而且每次進來都重新抓，不沿用舊清單
  const [products, inquiries] = await Promise.all([api.products({ activeOnly: true }), api.inquiries()]);
  if (!isCurrent()) return;

  // 從產品頁「立即詢價」帶過來的 ?product=P101&qty=3
  const pre = params.get("product");
  if (pre) {
    if (products.some((p) => p.id === pre)) form.product_id = pre;
    else toast(`產品 ${pre} 已下架或不存在，請改選其他產品`, "warn");
  }
  if (params.get("qty")) form.quantity = Math.max(1, parseInt(params.get("qty"), 10) || 1);
  if (!products.some((p) => p.id === form.product_id)) form.product_id = products[0]?.id || "";

  el.innerHTML = `
    <section class="page-head">
      <p class="eyebrow">Inquiry</p>
      <h1>客戶詢價</h1>
      <p class="lead">填寫需求後送出，業務窗口會在後台回覆報價。</p>
    </section>

    <div class="layout-split">
      <section class="panel">
        <h2>產品詢價單</h2>
        ${products.length ? "" : '<div class="notice notice-warn">目前沒有上架中的產品可以詢價。</div>'}
        <form id="inquiry-form" class="form-grid" novalidate>
          <label>聯絡人姓名<input name="customer_name" required maxlength="100" placeholder="例如：王大明" /></label>
          <label>公司／學校單位<input name="company" required maxlength="120" placeholder="例如：暨大資工系" /></label>
          <label class="span-2">聯絡 Email<input name="email" type="email" required maxlength="120" placeholder="name@example.com" /></label>
          <label>詢價產品
            <select name="product_id" required>
              ${products.map((p) => `<option value="${esc(p.id)}">${esc(p.id)}｜${esc(p.name)}</option>`).join("")}
            </select>
          </label>
          <label>採購數量<input name="quantity" type="number" min="1" max="100000" step="1" required /></label>
          <div class="estimate span-2" aria-live="polite">
            <div><span>單價</span><span id="unit-price">—</span></div>
            <div><span>數量</span><span id="qty-view">—</span></div>
            <div><span>固定物流處理費</span><span>${money(SHIPPING_FEE)}</span></div>
            <div class="estimate-total"><span>預估總金額（含運）</span><span id="estimated-total">—</span></div>
          </div>
          <label class="span-2">備註需求<textarea name="notes" rows="3" maxlength="1000" placeholder="例如：交期需求、開立統編…"></textarea></label>
          <div class="span-2 form-actions">
            <button type="submit" class="btn btn-primary" ${products.length ? "" : "disabled"}>送出詢價單</button>
            <span class="muted">實際報價以業務回覆為準</span>
          </div>
        </form>
      </section>

      <section class="panel">
        <h2>詢價單狀態追蹤</h2>
        <div id="inquiry-list"></div>
      </section>
    </div>`;

  const formEl = el.querySelector("#inquiry-form");
  // 把 store 裡暫存的內容填回表單：從別頁切回來，填到一半的資料還在
  for (const [k, v] of Object.entries(form)) {
    if (formEl.elements[k]) formEl.elements[k].value = v;
  }

  function updateEstimate() {
    const p = products.find((x) => x.id === formEl.elements.product_id.value);
    if (!p) return;
    const qty = Math.max(1, Math.floor(Number(formEl.elements.quantity.value) || 1));
    el.querySelector("#unit-price").textContent = money(p.price);
    el.querySelector("#qty-view").textContent = qty.toLocaleString("zh-TW");
    el.querySelector("#estimated-total").textContent = money(calcTotal(p.price, qty));
  }

  formEl.addEventListener("input", (e) => {
    if (e.target.name in form) form[e.target.name] = e.target.value;
    updateEstimate();
  });

  formEl.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!formEl.reportValidity()) return;
    const btn = formEl.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const qty = Math.max(1, Math.floor(Number(formEl.elements.quantity.value) || 1));
      const created = await api.createInquiry({
        customer_name: formEl.elements.customer_name.value.trim(),
        company: formEl.elements.company.value.trim(),
        email: formEl.elements.email.value.trim(),
        product_id: formEl.elements.product_id.value,
        quantity: qty,
        notes: formEl.elements.notes.value.trim(),
        // 不再傳 estimated_total：總金額由後端依資料庫定價計算，前端只負責「試算給人看」
      });
      toast(`詢價單 #${created.id} 已送出，總金額 ${money(created.estimated_total)}`);
      Object.assign(form, { product_id: formEl.elements.product_id.value, quantity: 2, notes: "" });
      formEl.elements.quantity.value = 2;
      formEl.elements.notes.value = "";
      updateEstimate();
      renderList(await api.inquiries());
    } catch (err) {
      toast(`送出失敗：${err.message}`, "error");
      // 可能是剛好被下架：重新整理選單
      if (/下架/.test(err.message)) renderInquiry(el, { params: new URLSearchParams(), isCurrent });
    } finally {
      btn.disabled = false;
    }
  });

  function renderList(rows) {
    const box = el.querySelector("#inquiry-list");
    if (!rows.length) {
      box.innerHTML = '<p class="muted">目前沒有詢價紀錄。</p>';
      return;
    }
    box.innerHTML = `<ul class="inquiry-cards">${rows
      .map(
        (r) => `
        <li class="inquiry-card">
          <div class="inquiry-top">
            <span class="inq-id">#${r.id}</span>
            <span class="status status-${esc(r.status)}">${esc(r.status)}</span>
          </div>
          <p><strong>${esc(r.customer_name)}</strong> <span class="muted">${esc(r.company)}</span></p>
          <p>${esc(r.product_name)}（${esc(r.product_id)}）× ${Number(r.quantity).toLocaleString("zh-TW")}
            <span class="inq-total">${money(r.estimated_total)}</span></p>
          <p class="reply">${r.admin_reply ? `業務回覆：${esc(r.admin_reply)}` : '<span class="muted">尚未回覆</span>'}</p>
          <p class="muted small">${esc(r.created_at)}</p>
        </li>`
      )
      .join("")}</ul>`;
  }

  updateEstimate();
  renderList(inquiries);
}
