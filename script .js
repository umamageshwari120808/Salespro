// ===== Sales Pro – Sales Management System (frontend only, data in JS arrays + localStorage) =====
const TAX = 0.18; // 18% GST

const seed = {
  products: [
    { id: 1, name: "Wireless Mouse", price: 799, stock: 120, category: "Accessories" },
    { id: 2, name: "Mechanical Keyboard", price: 2499, stock: 45, category: "Accessories" },
    { id: 3, name: "27\" Monitor", price: 14999, stock: 8, category: "Displays" },
    { id: 4, name: "USB-C Hub", price: 1599, stock: 60, category: "Accessories" },
    { id: 5, name: "Laptop Stand", price: 1199, stock: 5, category: "Office" }
  ],
  customers: [
    { id: 1, name: "John Smith", email: "john@acme.com", phone: "9876543210", company: "Acme Corp", region: "South" },
    { id: 2, name: "Sarah Johnson", email: "sarah@globex.com", phone: "9123456780", company: "Globex", region: "North" },
    { id: 3, name: "Priya Raman", email: "priya@initech.in", phone: "9988776655", company: "Initech", region: "West" }
  ],
  orders: [
    { id: 1, order_number: "ORD-001", customer: "John Smith", items: [{ name: "Wireless Mouse", qty: 2, price: 799 }], discount: 0, total: 1885.64, status: "delivered", date: "2026-09-12", payment_status: "paid" },
    { id: 2, order_number: "ORD-002", customer: "Sarah Johnson", items: [{ name: "27\" Monitor", qty: 1, price: 14999 }], discount: 5, total: 16813.88, status: "shipped", date: "2026-10-03", payment_status: "paid" },
    { id: 3, order_number: "ORD-003", customer: "Priya Raman", items: [{ name: "Mechanical Keyboard", qty: 2, price: 2499 }, { name: "USB-C Hub", qty: 1, price: 1599 }], discount: 0, total: 7784.46, status: "processing", date: "2026-11-15", payment_status: "unpaid" },
    { id: 4, order_number: "ORD-004", customer: "John Smith", items: [{ name: "Laptop Stand", qty: 3, price: 1199 }], discount: 10, total: 3819.71, status: "pending", date: "2026-12-02", payment_status: "unpaid" }
  ],
  invoices: [],
  users: [{ name: "Admin", email: "admin@salespro.com", password: "admin123" }]
};

// Load from localStorage, fall back to seed data
let db;
try { db = JSON.parse(localStorage.getItem("salesPro")) || structuredClone(seed); }
catch { db = structuredClone(seed); }
const save = () => { try { localStorage.setItem("salesPro", JSON.stringify(db)); } catch {} };

const $ = s => document.querySelector(s);
const money = n => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nextId = arr => arr.length ? Math.max(...arr.map(x => x.id)) + 1 : 1;
const badge = s => `<span class="badge ${s}">${s}</span>`;
const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2200); };
const openModal = html => { $("#modalBox").innerHTML = html; $("#modal").classList.add("open"); };
const closeModal = () => $("#modal").classList.remove("open");
$("#modal").addEventListener("click", e => { if (e.target.id === "modal" || e.target.dataset.close !== undefined) closeModal(); });

function calc(items, discount = 0) {
  const sub = items.reduce((s, i) => s + i.qty * i.price, 0);
  const disc = sub * discount / 100, tax = (sub - disc) * TAX;
  return { sub, disc, tax, total: +(sub - disc + tax).toFixed(2) };
}

// ===== Auth (simulated) =====
let registering = false;
$("#authToggle").onclick = e => {
  e.preventDefault(); registering = !registering;
  $("#authName").classList.toggle("hidden", !registering);
  $("#authBtn").textContent = registering ? "Create account" : "Sign in";
  e.target.textContent = registering ? "Have an account? Sign in" : "New here? Create an account";
};
$("#authForm").onsubmit = e => {
  e.preventDefault();
  const email = $("#authEmail").value.trim(), pass = $("#authPass").value;
  if (registering) {
    if (db.users.some(u => u.email === email)) return toast("That email is already registered");
    db.users.push({ name: $("#authName").value || "User", email, password: pass }); save();
  }
  const user = db.users.find(u => u.email === email && u.password === pass);
  if (!user) return toast("Wrong email or password");
  sessionStorage.setItem("salesUser", user.name); startApp();
};
$("#logoutBtn").onclick = () => { sessionStorage.removeItem("salesUser"); location.reload(); };
function startApp() { $("#auth").classList.add("hidden"); $("#userName").textContent = sessionStorage.getItem("salesUser"); renderAll(); }
if (sessionStorage.getItem("salesUser")) startApp();

// ===== Navigation =====
function showPage(id) {
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === id));
  document.querySelectorAll(".nav-links a").forEach(a => a.classList.toggle("active", a.hash === "#" + id));
  $("#pageTitle").textContent = id[0].toUpperCase() + id.slice(1);
  $("#sidebar").classList.remove("open");
  if (id === "dashboard") drawChart();
}
window.addEventListener("hashchange", () => showPage(location.hash.slice(1) || "dashboard"));
$("#menuBtn").onclick = () => $("#sidebar").classList.toggle("open");
$("#themeBtn").onclick = () => { document.body.classList.toggle("dark"); localStorage.setItem("theme", document.body.classList.contains("dark") ? "dark" : ""); drawChart(); };
if (localStorage.getItem("theme") === "dark") document.body.classList.add("dark");

// ===== Dashboard =====
function renderDashboard() {
  const active = db.orders.filter(o => o.status !== "cancelled");
  const revenue = active.reduce((s, o) => s + o.total, 0);
  const lowStock = db.products.filter(p => p.stock < 10).length;
  $("#stats").innerHTML = [
    ["Total revenue", money(revenue)], ["Orders", db.orders.length],
    ["Pending", db.orders.filter(o => o.status === "pending").length], ["Customers", db.customers.length], ["Low stock items", lowStock]
  ].map(([l, v]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
  $("#topProducts").innerHTML = salesBy(o => o.items.map(i => [i.name, i.qty * i.price])).slice(0, 5)
    .map(([n, v]) => `<li><span>${n}</span><b>${money(v)}</b></li>`).join("") || "<li>No sales yet</li>";
  $("#recentTable").innerHTML = orderHead(false) + [...db.orders].reverse().slice(0, 5).map(o => orderRow(o, false)).join("");
  drawChart();
}
function drawChart() {
  const c = $("#revChart"); if (!c || !c.offsetWidth) return;
  const ctx = c.getContext("2d"), dpr = devicePixelRatio || 1;
  c.width = c.offsetWidth * dpr; c.height = 220 * dpr; ctx.scale(dpr, dpr);
  const W = c.offsetWidth, H = 220, months = {};
  db.orders.filter(o => o.status !== "cancelled").forEach(o => { const m = o.date.slice(0, 7); months[m] = (months[m] || 0) + o.total; });
  const keys = Object.keys(months).sort().slice(-6), max = Math.max(...keys.map(k => months[k]), 1);
  const muted = getComputedStyle(document.body).getPropertyValue("--muted"), bw = W / Math.max(keys.length, 1);
  ctx.font = "12px Manrope"; ctx.textAlign = "center";
  keys.forEach((k, i) => {
    const h = (months[k] / max) * (H - 50), x = i * bw + bw * 0.2;
    ctx.fillStyle = "#2563EB"; ctx.fillRect(x, H - 25 - h, bw * 0.6, h);
    ctx.fillStyle = muted; ctx.fillText(new Date(k + "-01").toLocaleString("en", { month: "short" }), x + bw * 0.3, H - 8);
    ctx.fillText("₹" + Math.round(months[k] / 1000) + "k", x + bw * 0.3, H - 30 - h);
  });
}

// ===== Orders =====
const orderHead = (actions = true) => `<tr><th>Order #</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th><th>Payment</th>${actions ? "<th></th>" : ""}</tr>`;
const orderRow = (o, actions = true) => `<tr><td><a href="#" onclick="viewOrder(${o.id});return false">${o.order_number}</a></td><td>${o.customer}</td><td>${o.date}</td>
  <td>${money(o.total)}</td><td>${badge(o.status)}</td><td>${badge(o.payment_status)}</td>
  ${actions ? `<td><button class="act" title="View" onclick="viewOrder(${o.id})"><i class="fa-solid fa-eye"></i></button>
  <button class="act" title="Edit" onclick="orderForm(${o.id})"><i class="fa-solid fa-pen"></i></button>
  <button class="act" title="Invoice" onclick="makeInvoice(${o.id})"><i class="fa-solid fa-file-invoice"></i></button>
  <button class="act" title="Delete" onclick="deleteOrder(${o.id})"><i class="fa-solid fa-trash"></i></button></td>` : ""}</tr>`;

function filteredOrders() {
  const q = $("#orderSearch").value.toLowerCase(), st = $("#statusFilter").value;
  return db.orders.filter(o => (!st || o.status === st) && (o.order_number.toLowerCase().includes(q) || o.customer.toLowerCase().includes(q)));
}
function renderOrders() {
  const list = filteredOrders();
  $("#ordersTable").innerHTML = orderHead() + (list.map(o => orderRow(o)).join("") || `<tr><td colspan="7">No orders match. Clear the search or create an order.</td></tr>`);
}
$("#orderSearch").oninput = renderOrders; $("#statusFilter").onchange = renderOrders;
$("#newOrderBtn").onclick = () => orderForm();

function orderForm(id) {
  const o = db.orders.find(x => x.id === id) || { customer: "", items: [{ name: db.products[0]?.name, qty: 1 }], discount: 0, status: "pending", payment_status: "unpaid" };
  const opts = (list, sel) => list.map(v => `<option ${v === sel ? "selected" : ""}>${v}</option>`).join("");
  const itemRow = i => `<div class="item-row"><select class="it-name">${opts(db.products.map(p => p.name), i.name)}</select>
    <input class="it-qty" type="number" min="1" value="${i.qty}"><button type="button" class="act" onclick="this.parentNode.remove();orderTotals()"><i class="fa-solid fa-xmark"></i></button></div>`;
  window._itemRow = itemRow;
  openModal(`<h3>${id ? "Edit " + o.order_number : "Create order"}</h3>
  <form class="form" id="orderF" oninput="orderTotals()">
    <label>Customer</label><select id="oCust">${opts(db.customers.map(c => c.name), o.customer)}</select>
    <label>Products</label><div id="items">${o.items.map(itemRow).join("")}</div>
    <button type="button" class="btn ghost" onclick="items.insertAdjacentHTML('beforeend',_itemRow({qty:1}));orderTotals()">Add product</button>
    <label>Discount (%)</label><input id="oDisc" type="number" min="0" max="100" value="${o.discount || 0}">
    <label>Status</label><select id="oStatus">${opts(["pending", "processing", "shipped", "delivered", "cancelled"], o.status)}</select>
    <label>Payment</label><select id="oPay">${opts(["unpaid", "paid"], o.payment_status)}</select>
    <div class="summary" id="oSum"></div>
    <div class="row-end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">${id ? "Save changes" : "Create order"}</button></div>
  </form>`);
  orderTotals();
  $("#orderF").onsubmit = e => {
    e.preventDefault();
    const items = readItems(); if (!items.length) return toast("Add at least one product");
    const discount = +$("#oDisc").value || 0, data = { customer: $("#oCust").value, items, discount, total: calc(items, discount).total,
      status: $("#oStatus").value, payment_status: $("#oPay").value };
    if (id) Object.assign(o, data);
    else {
      items.forEach(i => { const p = db.products.find(p => p.name === i.name); if (p) p.stock = Math.max(0, p.stock - i.qty); });
      const nid = nextId(db.orders);
      db.orders.push({ id: nid, order_number: "ORD-" + String(nid).padStart(3, "0"), date: new Date().toISOString().slice(0, 10), ...data });
      toast(`Email sent to ${data.customer}: order confirmed (simulated)`);
    }
    save(); closeModal(); renderAll(); if (id) toast("Order saved");
  };
}
function readItems() {
  return [...document.querySelectorAll("#items .item-row")].map(r => {
    const name = r.querySelector(".it-name").value; return { name, qty: +r.querySelector(".it-qty").value || 1, price: db.products.find(p => p.name === name)?.price || 0 };
  });
}
function orderTotals() {
  const t = calc(readItems(), +$("#oDisc").value || 0);
  $("#oSum").innerHTML = `<span>Subtotal: ${money(t.sub)}</span><span>Discount: −${money(t.disc)}</span><span>GST 18%: ${money(t.tax)}</span><b>Total: ${money(t.total)}</b>`;
}
function deleteOrder(id) {
  const o = db.orders.find(x => x.id === id);
  openModal(`<h3>Delete ${o.order_number}?</h3><p>This removes the order and its invoice.</p>
    <div class="row-end"><button class="btn ghost" data-close>Keep order</button><button class="btn danger" id="confDel">Delete order</button></div>`);
  $("#confDel").onclick = () => { db.orders = db.orders.filter(x => x.id !== id); db.invoices = db.invoices.filter(i => i.order_id !== id); save(); closeModal(); renderAll(); toast("Order deleted"); };
}
function viewOrder(id) {
  const o = db.orders.find(x => x.id === id), c = db.customers.find(c => c.name === o.customer) || {}, t = calc(o.items, o.discount);
  openModal(`<h3>${o.order_number} ${badge(o.status)}</h3>
    <p><b>${o.customer}</b> · ${c.company || ""}<br>${c.email || ""} · ${c.phone || ""}</p><p>Date: ${o.date} &nbsp; Payment: ${badge(o.payment_status)}</p>
    <div class="table-wrap"><table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr>
    ${o.items.map(i => `<tr><td>${i.name}</td><td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.qty * i.price)}</td></tr>`).join("")}</table></div>
    <div class="summary"><span>Subtotal: ${money(t.sub)}</span><span>Discount (${o.discount || 0}%): −${money(t.disc)}</span><span>GST: ${money(t.tax)}</span><b>${money(o.total)}</b></div>
    <div class="row-end"><button class="btn ghost" data-close>Close</button><button class="btn" onclick="makeInvoice(${o.id})">Invoice</button></div>`);
}

// ===== Invoices =====
function makeInvoice(orderId) {
  let inv = db.invoices.find(i => i.order_id === orderId);
  const o = db.orders.find(x => x.id === orderId);
  if (!inv) { const id = nextId(db.invoices); inv = { id, order_id: orderId, invoice_number: "INV-" + String(id).padStart(4, "0"), amount: o.total, date: new Date().toISOString().slice(0, 10) }; db.invoices.push(inv); save(); renderInvoices(); }
  const t = calc(o.items, o.discount);
  openModal(`<div id="invoicePrint"><h3>Invoice ${inv.invoice_number}</h3><p><b>Sales Pro</b><br>Billed to: ${o.customer}<br>Order: ${o.order_number} · Date: ${inv.date}</p>
    <div class="table-wrap"><table><tr><th>Item</th><th>Qty</th><th>Amount</th></tr>${o.items.map(i => `<tr><td>${i.name}</td><td>${i.qty}</td><td>${money(i.qty * i.price)}</td></tr>`).join("")}</table></div>
    <div class="summary"><span>Subtotal: ${money(t.sub)}</span><span>Discount: −${money(t.disc)}</span><span>GST 18%: ${money(t.tax)}</span><b>Amount due: ${money(inv.amount)}</b></div></div>
    <div class="row-end"><button class="btn ghost" data-close>Close</button><button class="btn" onclick="window.print()"><i class="fa-solid fa-print"></i> Print / PDF</button></div>`);
}
function renderInvoices() {
  $("#invoicesTable").innerHTML = `<tr><th>Invoice #</th><th>Order</th><th>Customer</th><th>Date</th><th>Amount</th><th></th></tr>` + (db.invoices.map(i => {
    const o = db.orders.find(x => x.id === i.order_id) || {};
    return `<tr><td>${i.invoice_number}</td><td>${o.order_number || "-"}</td><td>${o.customer || "-"}</td><td>${i.date}</td><td>${money(i.amount)}</td>
    <td><button class="act" onclick="makeInvoice(${i.order_id})"><i class="fa-solid fa-eye"></i></button></td></tr>`;
  }).join("") || `<tr><td colspan="6">No invoices yet. Open an order and select Invoice.</td></tr>`);
}

// ===== Customers & Products (generic CRUD) =====
const schemas = {
  customers: { title: "customer", fields: ["name", "email", "phone", "company", "region"] },
  products: { title: "product", fields: ["name", "price", "stock", "category"], numeric: ["price", "stock"] }
};
function renderList(key) {
  const s = schemas[key];
  const extra = key === "customers" ? "<th>Orders</th><th>Spent</th>" : "";
  $(`#${key}Table`).innerHTML = `<tr>${s.fields.map(f => `<th>${f[0].toUpperCase() + f.slice(1)}</th>`).join("")}${extra}<th></th></tr>` + db[key].map(r => {
    const hist = key === "customers" ? (() => { const os = db.orders.filter(o => o.customer === r.name); return `<td>${os.length}</td><td>${money(os.reduce((s, o) => s + o.total, 0))}</td>`; })() : "";
    return `<tr>${s.fields.map(f => `<td class="${f === "stock" && r.stock < 10 ? "low" : ""}">${f === "price" ? money(r[f]) : r[f]}</td>`).join("")}${hist}
    <td><button class="act" onclick="recordForm('${key}',${r.id})"><i class="fa-solid fa-pen"></i></button>
    <button class="act" onclick="deleteRecord('${key}',${r.id})"><i class="fa-solid fa-trash"></i></button></td></tr>`;
  }).join("");
}
function recordForm(key, id) {
  const s = schemas[key], r = db[key].find(x => x.id === id) || {};
  openModal(`<h3>${id ? "Edit" : "Add"} ${s.title}</h3><form class="form" id="recF">
    ${s.fields.map(f => `<label>${f}</label><input name="${f}" value="${r[f] ?? ""}" ${s.numeric?.includes(f) ? 'type="number" min="0" step="any"' : ""} required>`).join("")}
    <div class="row-end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">Save ${s.title}</button></div></form>`);
  $("#recF").onsubmit = e => {
    e.preventDefault(); const data = Object.fromEntries(new FormData(e.target));
    s.numeric?.forEach(f => data[f] = +data[f]);
    id ? Object.assign(r, data) : db[key].push({ id: nextId(db[key]), ...data });
    save(); closeModal(); renderAll(); toast(`${s.title[0].toUpperCase() + s.title.slice(1)} saved`);
  };
}
function deleteRecord(key, id) {
  db[key] = db[key].filter(x => x.id !== id); save(); renderAll(); toast(`${schemas[key].title} deleted`);
}
$("#newCustomerBtn").onclick = () => recordForm("customers");
$("#newProductBtn").onclick = () => recordForm("products");

// ===== Reports =====
function salesBy(fn) {
  const m = {};
  db.orders.filter(o => o.status !== "cancelled").forEach(o => fn(o).forEach(([k, v]) => m[k] = (m[k] || 0) + v));
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}
function renderReports() {
  const li = ([n, v]) => `<li><span>${n}</span><b>${money(v)}</b></li>`;
  $("#byProduct").innerHTML = salesBy(o => o.items.map(i => [i.name, i.qty * i.price])).map(li).join("");
  $("#byRegion").innerHTML = salesBy(o => [[db.customers.find(c => c.name === o.customer)?.region || "Unknown", o.total]]).map(li).join("");
  $("#byStatus").innerHTML = ["pending", "processing", "shipped", "delivered", "cancelled"]
    .map(s => `<div class="${s}"><b>${db.orders.filter(o => o.status === s).length}</b>${s}</div>`).join("");
}

// ===== CSV export =====
$("#exportBtn").onclick = () => {
  const rows = [["Order", "Customer", "Date", "Total", "Status", "Payment"], ...filteredOrders().map(o => [o.order_number, o.customer, o.date, o.total, o.status, o.payment_status])];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(v => `"${v}"`).join(",")).join("\n")], { type: "text/csv" }));
  a.download = "orders.csv"; a.click();
};

function renderAll() {
  renderDashboard(); renderOrders(); renderInvoices(); renderList("customers"); renderList("products"); renderReports();
  showPage(location.hash.slice(1) || "dashboard");
}
