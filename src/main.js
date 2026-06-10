import "./styles.css";

const STORAGE_KEY = "zfl-11-customers";
const statusLabels = {
  new: "新线索",
  talking: "沟通中",
  won: "已成交",
  paused: "暂缓"
};

let state = loadState();
const app = document.querySelector("#app");

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved);
  const today = new Date();
  return {
    filter: "all",
    keyword: "",
    selectedCustomerId: null,
    customers: [
      {
        id: crypto.randomUUID(),
        name: "澄光摄影工作室",
        contact: "许晨",
        need: "需要一个预约拍摄的小程序展示页",
        budget: "1万-2万",
        status: "talking",
        nextDate: today.toISOString().slice(0, 10),
        note: "先发案例和报价结构"
      },
      {
        id: crypto.randomUUID(),
        name: "禾木餐饮",
        contact: "李经理",
        need: "门店活动页和会员引导",
        budget: "5千-1万",
        status: "new",
        nextDate: addDays(today, 2),
        note: "确认活动时间"
      }
    ]
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function render() {
  const customers = filteredCustomers();
  const due = state.customers.filter((customer) => isDueSoon(customer.nextDate) && customer.status !== "won").length;
  const active = state.customers.filter((customer) => ["new", "talking"].includes(customer.status)).length;
  const won = state.customers.filter((customer) => customer.status === "won").length;

  const selectedCustomer = state.selectedCustomerId
    ? state.customers.find((c) => c.id === state.selectedCustomerId)
    : null;

  app.innerHTML = `
    <main class="shell">
      <header class="header">
        <div>
          <p class="eyebrow">本地客户工作台</p>
          <h1>客户跟进台</h1>
        </div>
        <section class="stats">
          <div class="stat"><span>活跃客户</span><strong>${active}</strong></div>
          <div class="stat"><span>三天内跟进</span><strong>${due}</strong></div>
          <div class="stat"><span>已成交</span><strong>${won}</strong></div>
        </section>
      </header>

      <section class="layout">
        <aside class="panel">
          <h2>新增客户</h2>
          <form class="form" id="customer-form">
            <label>客户名称<input name="name" required placeholder="例如云杉咖啡"></label>
            <label>联系人<input name="contact" required placeholder="例如王店长"></label>
            <label>需求摘要<textarea name="need" required placeholder="客户想解决什么问题"></textarea></label>
            <label>预算范围<input name="budget" placeholder="例如1万-2万"></label>
            <label>跟进状态<select name="status">${renderStatusOptions("new")}</select></label>
            <label>下次联系日期<input name="nextDate" type="date" required></label>
            <label>备注<textarea name="note" placeholder="记录下一步动作"></textarea></label>
            <button class="primary" type="submit">保存客户</button>
          </form>
        </aside>

        <section>
          <div class="toolbar">
            <label>状态筛选<select id="status-filter"><option value="all">全部状态</option>${renderStatusOptions(state.filter)}</select></label>
            <label>搜索<input id="keyword" value="${escapeHtml(state.keyword)}" placeholder="客户、联系人或需求"></label>
            <button class="ghost" id="clear-done">隐藏已成交</button>
          </div>
          <div class="grid">
            ${customers.length ? customers.map(renderCustomer).join("") : `<div class="empty">还没有匹配的客户</div>`}
          </div>
        </section>
      </section>

      ${selectedCustomer ? renderDrawer(selectedCustomer) : ""}
    </main>
  `;

  bindEvents();
}

function renderStatusOptions(selected) {
  return Object.entries(statusLabels)
    .map(([value, label]) => `<option value="${value}" ${selected === value ? "selected" : ""}>${label}</option>`)
    .join("");
}

function renderCustomer(customer) {
  const isSelected = state.selectedCustomerId === customer.id;
  return `
    <article class="customer-card ${isSelected ? "selected" : ""}" data-view="${customer.id}">
      <div class="card-top">
        <div>
          <h3>${escapeHtml(customer.name)}</h3>
          <p>${escapeHtml(customer.contact)} · ${escapeHtml(customer.budget || "未填预算")}</p>
        </div>
        <span class="badge ${customer.status}">${statusLabels[customer.status]}</span>
      </div>
      <p>${escapeHtml(customer.need)}</p>
      ${isDueSoon(customer.nextDate) && customer.status !== "won" ? `<div class="due">需要跟进：${customer.nextDate}</div>` : ""}
      <div class="row">
        <span class="chip">下次联系 ${customer.nextDate}</span>
        <span class="chip">${escapeHtml(customer.note || "暂无备注")}</span>
      </div>
      <label>更新状态<select data-status="${customer.id}">${renderStatusOptions(customer.status)}</select></label>
      <div class="row">
        <button class="ghost" data-delete="${customer.id}">删除</button>
      </div>
    </article>
  `;
}

function renderDrawer(customer) {
  return `
    <div class="drawer-overlay" data-close-drawer></div>
    <aside class="drawer">
      <div class="drawer-header">
        <h2>客户详情</h2>
        <button class="ghost" data-close-drawer>关闭</button>
      </div>
      <form class="form drawer-form" id="detail-form" data-id="${customer.id}">
        <label>客户名称<input name="name" required value="${escapeHtml(customer.name)}"></label>
        <label>联系人<input name="contact" required value="${escapeHtml(customer.contact)}"></label>
        <label>需求摘要<textarea name="need" required>${escapeHtml(customer.need)}</textarea></label>
        <label>预算范围<input name="budget" value="${escapeHtml(customer.budget || "")}"></label>
        <label>跟进状态<select name="status">${renderStatusOptions(customer.status)}</select></label>
        <label>下次联系日期<input name="nextDate" type="date" required value="${customer.nextDate}"></label>
        <label>备注<textarea name="note">${escapeHtml(customer.note || "")}</textarea></label>
        <div class="drawer-actions">
          <button class="ghost" type="button" data-close-drawer>取消</button>
          <button class="primary" type="submit">保存修改</button>
        </div>
      </form>
    </aside>
  `;
}

function filteredCustomers() {
  const keyword = state.keyword.trim().toLowerCase();
  return state.customers.filter((customer) => {
    const matchesStatus = state.filter === "all" || customer.status === state.filter;
    const text = `${customer.name} ${customer.contact} ${customer.need}`.toLowerCase();
    return matchesStatus && (!keyword || text.includes(keyword));
  });
}

function bindEvents() {
  document.querySelector("#customer-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    state.customers.unshift({
      id: crypto.randomUUID(),
      name: data.name.trim(),
      contact: data.contact.trim(),
      need: data.need.trim(),
      budget: data.budget.trim(),
      status: data.status,
      nextDate: data.nextDate,
      note: data.note.trim()
    });
    saveState();
    render();
  });

  document.querySelector("#status-filter").addEventListener("change", (event) => {
    state.filter = event.target.value;
    saveState();
    render();
  });

  document.querySelector("#keyword").addEventListener("input", (event) => {
    state.keyword = event.target.value;
    saveState();
    render();
  });

  document.querySelector("#clear-done").addEventListener("click", () => {
    state.filter = "all";
    state.customers = state.customers.filter((customer) => customer.status !== "won");
    saveState();
    render();
  });

  document.querySelectorAll("[data-view]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target.closest("[data-status]") || event.target.closest("[data-delete]")) return;
      state.selectedCustomerId = card.dataset.view;
      saveState();
      render();
    });
  });

  document.querySelectorAll("[data-close-drawer]").forEach((el) => {
    el.addEventListener("click", () => {
      state.selectedCustomerId = null;
      saveState();
      render();
    });
  });

  const detailForm = document.querySelector("#detail-form");
  if (detailForm) {
    detailForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(event.target));
      const customerId = event.target.dataset.id;
      const customer = state.customers.find((item) => item.id === customerId);
      if (customer) {
        customer.name = data.name.trim();
        customer.contact = data.contact.trim();
        customer.need = data.need.trim();
        customer.budget = data.budget.trim();
        customer.status = data.status;
        customer.nextDate = data.nextDate;
        customer.note = data.note.trim();
      }
      saveState();
      render();
    });
  }

  document.querySelectorAll("[data-status]").forEach((select) => {
    select.addEventListener("change", () => {
      const customer = state.customers.find((item) => item.id === select.dataset.status);
      customer.status = select.value;
      saveState();
      render();
    });
  });

  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.delete;
      state.customers = state.customers.filter((customer) => customer.id !== id);
      if (state.selectedCustomerId === id) {
        state.selectedCustomerId = null;
      }
      saveState();
      render();
    });
  });
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString().slice(0, 10);
}

function isDueSoon(dateValue) {
  if (!dateValue) return false;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const diff = Math.ceil((new Date(dateValue) - start) / 86400000);
  return diff >= 0 && diff <= 3;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
}

render();
