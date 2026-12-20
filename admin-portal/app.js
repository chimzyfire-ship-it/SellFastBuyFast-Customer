import { AdminApi, ApiError } from "./api.mjs";
import {
  ACTIONS,
  SECTIONS,
  ROLES,
  canAct,
  canView,
  assertWorkspaceData,
  human,
  money,
  parseRoute,
  routeUrl,
  safeHttps,
  csvCell,
  recordStatus,
} from "./contracts.mjs";
import {
  esc,
  icon,
  button,
  link,
  date,
  title,
  badge,
  statusLabel,
  empty,
  panel,
  notice,
  field,
  textarea,
  select,
  facts,
  timeline,
  recordFacts,
  carrierName,
  listRow,
  LIST_COLUMNS,
  media,
} from "./ui.mjs";
const app = document.querySelector("#app");
const dialog = document.querySelector("#dialog");
const state = {
  viewer: null,
  api: null,
  auth: null,
  config: null,
  route: parseRoute(location.hash),
  data: null,
  controller: null,
  generation: 0,
  period: 7,
  collapsed: false,
  previousPages: new Map(),
  notice: "",
  busy: false,
  identityRun: 0,
  drafts: new Map(),
  preferences: { density: "comfortable" },
};
let modalTask = null;
let invitationToken = null;
let modalRevision = 0;
let lastFocus = null;
let toastTimer;
const allowed = (section) => canView(section, state.viewer);
const permitted = (capability) =>
  state.viewer?.capabilities?.includes(capability);
const recordPermission = (capability) =>
  allowed(state.route.section) &&
  state.data?.record?.version != null &&
  state.data.record.allowedActions?.includes(capability);
function toast(message, error = false) {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = `toast${error ? " error" : ""}`;
  el.setAttribute("role", error ? "alert" : "status");
  el.textContent = message;
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 7000);
}
function formError(form, error) {
  const node = form.querySelector("[data-error]");
  if (!node) return toast(errorMessage(error), true);
  node.textContent = error.message || String(error);
  node.focus();
}
function errorMessage(error) {
  if (error.status === 403)
    return "Your account does not have permission for this operation. Contact your workspace administrator.";
  if (error.status === 409 || error.status === 412)
    return "This record changed or is no longer eligible. Close this dialog and refresh the record before making another decision.";
  if (error.status === 429)
    return "Too many requests. Wait a moment, then retry.";
  if (error.status === 404)
    return "This record or admin service is unavailable. Refresh to check again, or contact your workspace administrator.";
  return error.message || "Something went wrong. Please try again.";
}
function showDialog(heading, body, task = null) {
  ++modalRevision;
  if (dialog.open) dialog.close();
  else lastFocus = document.activeElement;
  modalTask = task;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(heading)}</h2><button type="button" class="icon-btn" data-action="close-dialog" aria-label="Close dialog">${icon("close")}</button></div><div class="dialog-body">${body}</div>`;
  dialog.showModal();
}
function closeDialog() {
  if (state.busy) return;
  dialog.close();
}
dialog.addEventListener("cancel", (e) => {
  if (state.busy) e.preventDefault();
});
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  ++modalRevision;
  dialog.innerHTML = "";
  modalTask = null;
  if (lastFocus?.isConnected) lastFocus.focus();
  if (!state.viewer && state.auth && !dialog.open)
    authPage(
      "sign-in",
      "Complete sign-in and identity verification to open the workspace.",
    );
});
const errorSlot =
  '<p class="dialog-error" data-error role="alert" tabindex="-1"></p>';
const formFoot = (label) =>
  `${errorSlot}<div class="dialog-foot">${button("Cancel", "close-dialog")}<button class="btn primary" type="submit">${esc(label)}</button></div>`;
function shell() {
  const { viewer, route } = state;
  const current = SECTIONS[route.section];
  const nav = [];
  let group = "";
  for (const [key, s] of Object.entries(SECTIONS)) {
    if (!allowed(key)) continue;
    if (key !== "overview" && group !== s.group)
      nav.push(`<div class="nav-group">${esc(s.group)}</div>`);
    group = s.group;
    const active = route.section === key ? 'class="active" aria-current="page"' : "";
    nav.push(`<a href="${routeUrl(key)}" title="${esc(s.title)}" aria-label="${esc(s.title)}" ${active}>${icon(s.icon)}<span>${esc(s.title)}</span></a>`);
  }
  const name = viewer.name || viewer.email || "Operator";
  const role = ROLES[viewer.roles.find(key => Object.hasOwn(ROLES, key))];
  const scroll = document.querySelector(".nav")?.scrollTop || 0;
  app.innerHTML = `<aside class="sidebar" id="sidebar" aria-label="Workspace navigation">
    <div class="brand-row"><a class="brand" href="#/overview"><img src="assets/sellfastbuyfast-logo.png" alt="SellFastBuyFast" class="sidebar-logo"></a>
      <button class="icon-btn mobile-menu" data-action="menu-close" aria-label="Close navigation">${icon("close")}</button></div>
    <nav class="nav" aria-label="Main navigation">${nav.join("")}</nav>
    <div class="staff"><div class="avatar">${esc(name.slice(0,2).toUpperCase())}</div>
      <div class="staff-info"><strong title="${esc(name)}">${esc(name)}</strong><span>${esc(role)}</span></div>
      <button class="icon-btn" data-action="sign-out" aria-label="Sign out" title="Sign out">${icon("logout")}</button>
    </div>
  </aside>
  <button class="mobile-scrim" tabindex="-1" data-action="menu-close" aria-label="Close navigation"></button>
  <div class="workspace">
    <header class="topbar">
      <button class="icon-btn mobile-menu" data-action="menu" aria-label="Open navigation" aria-controls="sidebar" aria-expanded="false">${icon("menu")}</button>
      <button class="icon-btn rail-toggle" data-action="rail" aria-label="Toggle sidebar labels" title="Toggle sidebar labels"
        aria-controls="sidebar" aria-expanded="${!state.collapsed}">${icon("sidebar")}</button>
      <div class="breadcrumb"><a href="#/overview">Operations</a>${icon("chevron")}<strong>${esc(current?.title || "Page not found")}</strong></div>
      <button class="btn search-launch" data-action="search" aria-label="Search workspace">${icon("search")}<span>Search records or go to…</span><kbd>${/Mac|iPhone|iPad/.test(window.navigator?.platform) ? "⌘ K" : "Ctrl K"}</kbd></button>
      <button class="btn queue-launch" data-action="queue" aria-label="Open work queue" title="Work queue">${icon("inbox")}<span>Work queue</span></button>
      <button class="icon-btn" data-action="health" aria-label="System health" title="System health">${icon("pulse")}</button>
      <a class="icon-btn" href="#/settings" aria-label="Workspace settings" title="Workspace settings">${icon("settings")}</a>
    </header>
    <main id="main" class="content" tabindex="-1"></main>
  </div>`;
  document.body.dataset.collapsed = String(state.collapsed);
  document.body.dataset.density = state.preferences.density;
  const sidebar = document.querySelector(".nav");
  if (sidebar) {
    sidebar.scrollTop = scroll;
    if (window.innerWidth > 760) sidebar.querySelector(".active")?.scrollIntoView({ block: "nearest" });
  }
}
function heading(section, tools = "") {
  const s = SECTIONS[section];
  return `<div class="page-heading"><div><h1>${esc(s.title)}</h1><p>${esc(s.description)}</p></div><div class="page-tools">${tools}</div></div>`;
}

function render(html) {
  const main = document.querySelector("#main");
  if (!main) return;
  main.innerHTML = html;
  document.title = `${SECTIONS[state.route.section]?.title || "Workspace"} · SellFastBuyFast`;
}
function refreshTools() {
  return `<button type="button" class="btn" data-action="refresh">${icon("refresh")}Refresh</button>`;
}
function readStateError(error) {
  return `${notice(errorMessage(error), "error")}${empty(error.status === 403 ? "Access restricted" : "Workspace unavailable", "Try again or open another page.", button("Try again", "refresh", true))}${error.requestId ? `<p class="small muted">Request reference: ${esc(error.requestId)}</p>` : ""}`;
}
async function loadRoute({ focus = true } = {}) {
  if (!state.viewer) return;
  state.controller?.abort();
  state.controller = new AbortController();
  const signal = state.controller.signal;
  const generation = ++state.generation;
  state.route = parseRoute(location.hash);
  state.data = null;
  clearTimeout(state.overviewTimer);
  shell();
  if (focus) {
    window.scrollTo?.(0,0);
    document.querySelector("#main")?.focus({preventScroll:true});
  }
  const r = state.route;
  if (!Object.hasOwn(SECTIONS, r.section)) {
    render(
      empty(
        "Page not found",
        "This address does not match a workspace.",
        link("Back to overview", "overview"),
      ),
    );
    return;
  }
  if (!allowed(r.section)) {
    render(
      heading(r.section) +
        empty(
          "Access restricted",
          "Your role does not include this workspace.",
          link("Back to overview", "overview"),
        ),
    );
    return;
  }
  if (r.id && ["settings", "overview"].includes(r.section)) {
    render(
      empty(
        "Page not found",
        "This workspace has no record at this address.",
        link("Open workspace", r.section),
      ),
    );
    return;
  }
  if (r.section === "settings") {
    renderSettings();
    return;
  }
  render(
    heading(r.section) +
      `<section class="panel panel-body" aria-busy="true" aria-label="Loading workspace"><div class="skeleton wide"></div><div class="skeleton block"></div><div class="skeleton wide"></div></section>`,
  );
  try {
    const data =
      r.section === "overview"
        ? await state.api.request("/v1/admin/overview", { signal })
        : r.id
          ? await state.api.detail(r.section, r.id, signal)
          : await state.api.list(r.section, r, signal);
    if (generation !== state.generation) return;
    if (
      !data ||
      (r.id && (!data.record || String(data.record.id) !== r.id)) ||
      (!r.id && r.section !== "overview" && !Array.isArray(data.items))
    )
      throw new ApiError(
        "The service returned an incomplete workspace response. Contact your administrator.",
        "INVALID_RESPONSE",
      );
    assertWorkspaceData(r.section, r.id, data);
    if (data.nextCursor) {
      if (state.previousPages.size >= 100) state.previousPages.clear();
      state.previousPages.set(data.nextCursor, r.cursor);
    }
    state.data = data;
    render(
      r.section === "overview"
        ? overview(data)
        : r.id
          ? detail(data)
          : list(data),
    );
    if (state.notice) {
      document
        .querySelector("#main")
        .insertAdjacentHTML("afterbegin", notice(state.notice, "success"));
      state.notice = "";
    }
  } catch (error) {
    if (generation !== state.generation || error.name === "AbortError") return;
    if (error.status === 401) {
      state.viewer = null;
      authPage("sign-in", "Your session has expired. Sign in to continue.");
      return;
    }
    render(heading(r.section) + readStateError(error));
  }

  scheduleOverviewPoll();
}
function scheduleOverviewPoll() {
  clearTimeout(state.overviewTimer);
  const generation = state.generation;
  if (!state.viewer || state.route.section !== "overview" || state.route.id) return;
  state.overviewTimer = setTimeout(async () => {
    const current = () => generation === state.generation && state.viewer;
    try {
      if (!current() || document.hidden || state.busy || dialog.open) return;
      const data = await state.api.request("/v1/admin/overview", { signal: state.controller.signal });
      if (!current() || state.busy || dialog.open) return;
      assertWorkspaceData("overview", "", data);
      const { asOf, ...summary } = data;
      const { asOf: previousTime, ...previous } = state.data || {};
      const changed = JSON.stringify(summary) !== JSON.stringify(previous);
      const updated = document.querySelector("#updated");
      // Leave keyboard focus and open menus undisturbed during background updates.
      if (!updated || (changed &&
          !document.activeElement?.closest("#main :is(a, button, select)"))) {
        state.data = data;
        render(overview(data));
      } else if (!changed) {
        updated.textContent = "Updated " + date(asOf);
      }
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) {
        await loadRoute();
        return;
      }
      const updated = document.querySelector("#updated");
      if (updated) updated.textContent = "Update failed · Refresh to retry";
    } finally {
      if (current()) scheduleOverviewPoll();
    }
  }, 30000);
}

function queueLinks(data) {
  const queues = data.queues.filter(q => allowed(q.section)).sort((a,b) => b.count - a.count);
  return queues.map(q => `<a class="attention-item" href="${esc(routeUrl(q.section, "", {status:q.status}))}">
    <span class="item-icon" data-kind="${esc(q.section)}">${icon(SECTIONS[q.section].icon)}</span>
    <strong>${esc(q.label)}</strong><span class="queue-count ${q.count ? "waiting" : ""}">${esc(q.count ?? "—")}</span>
    ${icon("chevron")}</a>`).join("") || empty("No work queued", "There are no review queues for your role.");
}

async function queueDialog() {
  showDialog("Work queue", '<p role="status">Checking for updates…</p>');
  const revision = modalRevision;
  try {
    const data = await state.api.request("/v1/admin/overview");
    if (revision !== modalRevision || !state.viewer || !dialog.open) return;
    assertWorkspaceData("overview", "", data);
    dialog.querySelector(".dialog-body").innerHTML = queueLinks(data);
  } catch (err) {
    if (revision === modalRevision && dialog.open)
      dialog.querySelector(".dialog-body").innerHTML = notice(errorMessage(err), "error") + button("Try again","queue");
  }
}

function orderChart(days) {
  const visible = days.slice(-state.period);
  const total = visible.reduce((sum,d) => sum + d.count, 0);
  if (!total) return empty("No orders in this period", "Try another date range or check back after checkout.");
  const max = Math.max(1, ...visible.map(d => d.count));
  const bars = visible.map((d, i) => {
    const day = new Date(d.day + "T12:00:00Z");
    const label = day.toLocaleDateString("en-GB", {day:"numeric", month:"short", timeZone:"Africa/Lagos"});
    const tick = state.period === 7 ? day.toLocaleDateString("en-GB", {weekday:"short", timeZone:"Africa/Lagos"})
      : i % 6 === 0 || i === visible.length - 1 ? label : "";
    const height = 100 * d.count / max;
    const description = label + " · " + d.count.toLocaleString("en-NG") + (d.count === 1 ? " order" : " orders");
    return `<div class="bar" role="listitem" aria-label="${esc(description)}" title="${esc(description)}">
      <svg aria-hidden="true" viewBox="0 0 24 100" preserveAspectRatio="none">
        <rect class="bar-track" width="24" height="100" rx="3"/>
        <rect y="${100-height}" width="24" height="${height}" rx="2"/>
      </svg><span aria-hidden="true">${esc(tick)}</span>
    </div>`;
  }).join("");
  return `<div class="chart-total"><strong>${total.toLocaleString("en-NG")}</strong> order${total === 1 ? "" : "s"} created</div>
    <div class="plot"><div class="axis"><span>${max.toLocaleString("en-NG")}</span><span>0</span></div>
    <div class="bars period-${state.period}" role="list" aria-label="Daily order counts in Lagos time">${bars}</div></div>`;
}

function recentOrders(orders, customerId = "") {
  if (!allowed("orders") || !Array.isArray(orders)) return "";
  return panel("Recent orders",
    orders.length ? orders.map(o =>
      `<a class="recent-order" href="${esc(routeUrl("orders", o.id))}">
        <span><strong>${esc(o.reference)}</strong><small>${esc(o.merchantName)} · ${esc(date(o.updatedAt))}</small></span>
        ${badge(o.status)}<strong>${money(o.totalMinor)}</strong>${icon("chevron")}</a>`).join("")
      : empty("No orders yet","New orders will appear here after checkout."),
    link("View all orders","orders","",{q:customerId},"text-link"));
}

function overview(data) {
  const metrics = data.metrics.filter(m => allowed(m.section));
  const pending = allowed("merchants") ? data.pendingMerchants || [] : [];
  const showOrders = allowed("orders") && Array.isArray(data.recentOrders);
  const registrations = pending.length ? panel("Merchant applications", pending.map(m =>
    `<a class="attention-item" href="${esc(routeUrl("merchants", m.id))}">
      <span class="item-icon">${icon("store")}</span>
      <span><strong>${esc(m.businessName || m.slug)}</strong><small>${esc(date(m.updatedAt || m.createdAt))}</small></span>
      <span class="review-link">Review ${icon("arrow")}</span></a>`).join(""),
      link("All applications","merchants","",{status:"in_review"},"text-link")) : "";
  const chart = showOrders && data.orderDays?.length ? panel("Order volume",
    `<div id="order-chart" aria-live="polite">${orderChart(data.orderDays)}</div>`,
    `<select aria-label="Order volume period" id="period">
      <option value="7" ${state.period===7?"selected":""}>Last 7 days</option>
      <option value="30" ${state.period===30?"selected":""}>Last 30 days</option>
    </select>`) : "";
  const recent = showOrders ? recentOrders(data.recentOrders) : "";
  const activity = panel("Recent activity", timeline(data.activity.slice(0,5)),
    allowed("audit") ? link("View audit trail","audit","",{},"text-link") : "");
  const pendingQueues = data.queues.filter(q => allowed(q.section) && q.count > 0);
  const queue = panel("Needs your attention",
    pendingQueues.length ? queueLinks({queues: pendingQueues}) : empty("All caught up", "No pending reviews in your queues."),
    button("All queues", "queue"));
  return `<div class="page-heading"><div><h1>Marketplace overview</h1>
    <p id="updated">${data.asOf ? "Updated " + esc(date(data.asOf)) : "Last update unavailable"}</p>
    </div><div class="page-tools">${refreshTools()}</div></div>
    <div class="metrics">${metrics.map(m => `<a class="metric" data-kind="${esc(m.section)}"
      href="${esc(routeUrl(m.section,"",{status:m.status}))}">
      <span class="metric-icon">${icon(SECTIONS[m.section].icon)}</span>
      <span class="metric-top">${esc(m.label)}</span>
      <strong class="metric-value">${esc(m.format==="money" ? money(m.value) : m.value?.toLocaleString("en-NG") ?? "—")}</strong>
      ${icon("diagonal")}</a>`).join("")}</div>
    <div class="dashboard-grid">
      <div class="stack">${showOrders ? chart + recent : queue}${registrations}</div>
      <div class="stack">${showOrders ? queue : ""}${activity}</div>
    </div>`;
}

function customerFilters(counts, route) {
  if (!Array.isArray(counts)) return "";
  const statuses = ["", ...SECTIONS.customers.statuses];
  return `<nav class="status-tabs" aria-label="Customer status">${statuses.map(status => {
    const count = counts.reduce((total, item) =>
      !status || item.status === status ? total + Number(item.count) : total, 0);
    const url = routeUrl("customers", "", { q:route.q, sort:route.sort, status });
    return `<a href="${esc(url)}" ${route.status === status ? 'aria-current="page"' : ""}>
      ${status ? esc(statusLabel(status)) : "All customers"} <span>${count.toLocaleString("en-NG")}</span></a>`;
  }).join("")}</nav>`;
}

function list(data) {
  const r = state.route,
    s = SECTIONS[r.section];
  const create =
    r.section === "content" && permitted("content:create")
      ? button("Create campaign", "create-content", true)
      : r.section === "access" && permitted("access:invite")
        ? button("Invite operator", "invite", true)
        : "";
  const filtered = Boolean(r.q || r.status || r.sort !== "updated_desc");
  const query = { q:r.q, status:r.status, sort:r.sort, cursor:r.cursor };
  const placeholder = {
    orders: "Order, merchant or tracking no.",
    catalogue: "Product, merchant or SKU",
    merchants: "Business name, email or store handle",
    customers: "Name, email, phone or ID",
    support: "Subject, customer or order ID",
    audit: "Action, operator or record ID",
  }[r.section] || "Search " + s.title.toLowerCase();
  const tabs = r.section === "customers" ? customerFilters(data.statusCounts, r) : "";
  const statusFilter = tabs ? `<input type="hidden" name="status" value="${esc(r.status)}">` : s.statuses ? `<label><span class="sr-only">Status</span>
    <select name="status"><option value="">All statuses</option>
    ${s.statuses.map(value => `<option value="${value}" ${r.status === value ? "selected" : ""}>${esc(statusLabel(value))}</option>`).join("")}
    </select></label>` : "";
  const toolbar = `<form class="table-tools" data-form="filter">
    <label class="search-field">${icon("search")}<span class="sr-only">Search ${esc(s.title)}</span>
      <input type="search" name="q" value="${esc(r.q)}" placeholder="${esc(placeholder)}" maxlength="200"></label>
    <div class="filters">${statusFilter}
      <label><span class="sr-only">Sort records</span><select name="sort">
        <option value="updated_desc" ${r.sort === "updated_desc" ? "selected" : ""}>Recently updated</option>
        <option value="created_desc" ${r.sort === "created_desc" ? "selected" : ""}>Newest first</option>
        <option value="created_asc" ${r.sort === "created_asc" ? "selected" : ""}>Oldest first</option>
      </select></label>
      <button class="btn primary" type="submit">${tabs ? "Search" : "Apply filters"}</button>
      ${filtered || r.cursor ? link("Clear",r.section) : ""}
    </div></form>`;
  const table = data.items.length ? `<div class="table-scroll"><table class="records">
      <caption class="sr-only">${esc(s.title)} records</caption>
      <thead><tr>${LIST_COLUMNS[r.section].map(([label]) => `<th scope="col">${esc(label)}</th>`).join("")}
      <th scope="col"><span class="sr-only">Open record</span></th></tr></thead>
      <tbody>${data.items.map(item => listRow(r.section, item, s.icon, query)).join("")}</tbody>
    </table></div>` : empty(filtered ? "No matching records" : "No records yet",
      filtered ? "Try another search or clear the filters." : "New records will appear here.",
      filtered ? link("Clear filters",r.section) : "");
  const next = data.nextCursor ? link("Next page",r.section,"",{...query,cursor:data.nextCursor}) : "";
  const previous = state.previousPages.get(r.cursor);
  const paging = `<div class="table-footer"><span>${data.items.length} ${data.items.length===1 ? "record" : "records"} on this page</span>
    <div class="row">${r.cursor ? link("First page",r.section,"",{...query,cursor:""}) : ""}
    ${previous ? link("Previous page",r.section,"",{...query,cursor:previous}) : ""}${next}</div></div>`;
  return heading(r.section, `${refreshTools()}<button type="button" class="btn" data-action="export"
    title="Download this page as CSV" ${data.items.length ? "" : "disabled"}>${icon("download")}Export CSV</button>${create}`) +
    `<section class="panel record-list" data-section="${esc(r.section)}">${tabs}${toolbar}${table}${paging}</section>`;
}

function relatedLinks(record, stores = []) {
  if (state.route.section === "content" && ["product", "merchant"].includes(record.targetType)) {
    record = { ...record, [record.targetType + "Id"]: record.targetId };
  }
  const links = [
    ["merchantId", "merchants", "Merchant", record.merchantName],
    ["customerId", "customers", "Customer", record.customerName],
    ["orderId", "orders", "Order"],
    ["productId", "catalogue", "Product"],
    ["returnId", "returns", "Return"],
    ["disputeId", "disputes", "Dispute"],
    ["refundId", "refunds", "Refund"],
    ["payoutId", "payouts", "Payout"],
  ].filter(([key, section]) => record[key] && allowed(section))
    .map(([key,section,label,name]) =>
      `<a class="related" href="${esc(routeUrl(section, record[key]))}"><span>${label}<small>${esc(name || "View " + label.toLowerCase())}</small></span>${icon("arrow")}</a>`);
  if (state.route.section === "customers" && allowed("merchants")) {
    for (const store of stores) {
      links.push(`<a class="related" href="${esc(routeUrl("merchants", store.id))}"><span>Merchant account<small>${esc(store.name)}</small></span>${icon("arrow")}</a>`);
    }
  }
  const destinations = {
    merchants: ["catalogue","orders","returns","payouts"],
    customers: ["orders","support","returns","refunds"],
    orders: ["support","returns","disputes","refunds"],
  };
  for (const section of destinations[state.route.section] || []) {
    if (allowed(section)) links.push(`<a class="related" href="${esc(routeUrl(section,"",{q:record.id}))}">${esc(SECTIONS[section].title)}${icon("arrow")}</a>`);
  }
  return links.join("") || '<p class="small muted">No linked records available.</p>';
}

function orderSummary(record, query) {
  const stages = ["payment_confirmed","processing","in_transit","delivered","completed"];
  const position = stages.indexOf(record.status);
  const hints = {
    pending_payment: "Waiting for payment confirmation. Stock is reserved temporarily.",
    payment_confirmed: "The merchant can now accept the order in their fulfilment queue.",
    processing: record.shipmentStatus === "packed" ? "Packed and awaiting courier handover." : "The merchant accepted this order and can prepare it for dispatch.",
    in_transit: "The parcel is with the courier. Check tracking for delivery updates.",
    delivered: "Delivery recorded. Check the return deadline before resolving a request.",
    cancelled: "This order has been cancelled. Check any linked refund before advising the customer.",
    disputed: "Check the linked dispute for evidence and the current decision.",
  };
  return `<div class="stack">
    ${panel("Order progress", `${position < 0 ? badge(record.status) : `<ol class="progress-steps">${stages.map((status,i) =>
      `<li ${i===position ? 'aria-current="step"' : ""} class="${i<=position?"reached":""}"><span>${i<position ? icon("check") : i+1}</span>${["Paid","Accepted","In transit","Delivered","Complete"][i]}</li>`).join("")}</ol>`}
      ${hints[record.status] ? `<p class="step-hint">${esc(hints[record.status])}</p>` : ""}`,
      link("Items & delivery","orders",record.id,{...query,tab:"fulfilment"},"text-link"))}
    ${panel("Order details", recordFacts("orders",record))}
  </div>`;
}

function detail(data) {
  const r = state.route,
    record = data.record,
    s = SECTIONS[r.section];
  const tabs = [
    ["details", "Details"],
    ...(data.media?.length || data.documents?.length || r.tab === "evidence"
      ? [["evidence", "Documents & media"]] : []),
    ["activity", "Activity"],
  ];
  if (
    [
      "support",
      "disputes",
      "returns",
      "orders",
      "customers",
      "merchants",
    ].includes(r.section)
  )
    tabs.push(["notes", "Internal notes"]);
  if (r.section === "support")
    tabs.splice(1, 0, ["conversation", "Conversation"]);
  if (r.section === "catalogue") {
    tabs.length = 0;
    tabs.push(["details", "Review listing"]);
  }
  if (r.section === "orders")
    tabs.splice(1, 0, ["fulfilment", "Items & delivery"]);
  if (["refunds", "payouts", "reconciliation"].includes(r.section))
    tabs.splice(1, 0, ["ledger", "Ledger entries"]);
  if (!tabs.some(([key]) => key === r.tab))
    return (
      heading(r.section) +
      empty(
        "Tab not found",
        "Choose a valid record view.",
        link("Open details", r.section, r.id),
      )
    );
  const actions = Object.entries(ACTIONS).filter(
    ([key, a]) => a.section === r.section && canAct(key, record, state.viewer),
  );
  const draft = state.drafts.get(`${r.section}/${r.id}/note`) || "";
  let body = "";
  if (r.section === "merchants") {
    const evidencePanel = panel(
      "Documents & media",
      `<div class="stack">${panel("Submitted images", media(data.media))}${panel("Documents", (data.documents || []).length ? data.documents.map((d) => `<article class="document">${icon("file")}<div><strong>${esc(d.name)}</strong><small>${esc(d.type || "Submitted document")} · ${esc(date(d.createdAt))}</small></div>${button("Open", "document", false, `data-id="${esc(d.id)}"`)}</article>`).join("") : empty("No documents supplied", "Supporting documents will appear here after submission."))}</div>`,
    );
    const activityPanel = panel("Activity history", timeline(data.activity));
    const notesPanel = panel(
      "Internal notes",
      `<p class="small muted note-hint">Visible to authorized operators. Customer-facing replies belong in the support conversation.</p>${timeline(data.notes)}${recordPermission("add_note") ? `<form data-form="note">${textarea("note", "Add an internal note", draft, 'required minlength="3" maxlength="2000" data-draft="note"')}${errorSlot}<button class="btn primary" type="submit">Save note</button></form>` : ""}`,
    );
    if (r.tab === "details")
      body = merchantReview(data, actions, draft);
    else if (r.tab === "evidence")
      body = evidencePanel;
    else if (r.tab === "activity")
      body = activityPanel;
    else if (r.tab === "notes")
      body = notesPanel;
    else
      body = merchantReview(data, actions, draft);
  } else {
    if (r.tab === "details")
      body = r.section === "catalogue"
        ? catalogueReview(data, actions)
        : r.section === "orders"
          ? orderSummary(record, { q:r.q, status:r.status, sort:r.sort, cursor:r.cursor })
          : panel(r.section === "customers" ? "Customer profile" : s.title + " · Details", recordFacts(r.section, record) +
            (r.section === "content" && safeHttps(record.imageUrl)
              ? media([{url:record.imageUrl, alt:record.altText, label:"Campaign image"}]) : ""));
    if (r.section === "customers" && r.tab === "details")
      body = `<div class="stack">${body}${recentOrders(data.recentOrders, record.id)}</div>`;
    if (r.tab === "activity")
      body = panel("Activity history", timeline(data.activity));
    if (r.tab === "evidence")
      body = `<div class="stack">${panel("Submitted images", media(data.media))}${panel("Documents", (data.documents || []).length ? data.documents.map((d) => `<article class="document">${icon("file")}<div><strong>${esc(d.name)}</strong><small>${esc(d.type || "Submitted document")} · ${esc(date(d.createdAt))}</small></div>${button("Open", "document", false, `data-id="${esc(d.id)}"`)}</article>`).join("") : empty("No documents supplied", "Supporting documents will appear here after submission."))}</div>`;
    if (r.tab === "notes")
      body = panel(
        "Internal notes",
        `<p class="small muted note-hint">Visible to authorized operators. Customer-facing replies belong in the support conversation.</p>${timeline(data.notes)}${recordPermission("add_note") ? `<form data-form="note">${textarea("note", "Add an internal note", draft, 'required minlength="3" maxlength="2000" data-draft="note"')}${errorSlot}<button class="btn primary" type="submit">Save note</button></form>` : ""}`,
      );
    if (r.tab === "conversation")
      body = panel(
        "Customer conversation",
        `${(data.messages || []).map((m) => `<article class="message ${m.senderRole === "agent" ? "agent" : ""}"><strong>${esc(m.senderName || human(m.senderRole))}</strong>${esc(m.body)}<small>${esc(date(m.createdAt))}</small></article>`).join("") || empty("No messages yet", "Messages from this support conversation will appear here.")}${recordPermission("reply_ticket") && ["open", "pending"].includes(record.status) ? `<form data-form="reply">${textarea("message", "Reply to customer", state.drafts.get(`support/${r.id}/reply`) || "", 'required maxlength="5000" data-draft="reply"')}<p class="small muted">Your reply will be sent to the customer and may trigger a notification.</p>${errorSlot}<button class="btn primary" type="submit">Send reply</button></form>` : '<p class="small muted">This conversation is read-only in its current state or for your role.</p>'}`,
      );
    if (r.tab === "fulfilment")
      body = `<div class="stack">${panel(
        "Order amounts",
        facts([
          ["Items", money(data.pricing?.subtotalMinor)],
          ["Delivery", money(data.pricing?.deliveryFeeMinor)],
          ["VAT included in total", money(data.pricing?.includedVatMinor)],
          ["Order total", money(data.pricing?.totalAmountMinor)],
        ]),
      )}${panel(
        "Order items",
        (data.items || []).map(i =>
          `<div class="related"><div>${i.productId && allowed("catalogue")
            ? link(i.name, "catalogue", i.productId, {}, "text-link")
            : esc(i.name)}<small>${esc(i.variantName)} · Qty ${esc(i.quantity)}</small></div>
            <strong>${money(i.totalMinor)}</strong></div>`).join("") ||
            empty("No items supplied", "Refresh to check the order again."),
      )}${panel(
        "Shipment",
        facts([
          ["Carrier", carrierName(record.carrier)],
          ["Tracking number", record.trackingNumber],
          ["Delivery status", human(record.shipmentStatus)],
          ...(record.bookingStatus ? [["Pickup booking",human(record.bookingStatus)],["Courier reference",record.bookingReference]] : []),
          ["Verified delivery", date(record.deliveredAt)],
        ]),
      )}${panel("Tracking events", timeline(data.tracking))}</div>`;
    if (r.tab === "ledger")
      body = panel(
        "Ledger entries",
        simpleTable(
          ["Reference", "Account", "Direction", "Amount", "Recorded"],
          (data.entries || []).map((e) => [
            e.reference,
            e.accountName,
            human(e.direction),
            money(e.amountMinor),
            date(e.createdAt),
          ]),
        ),
      );
  }
  const extra = [];
  if (recordPermission("assign") && r.section !== "merchants")
    extra.push(button("Assign operator", "assign"));
  if (
    r.section === "content" &&
    recordPermission("edit_content") &&
    record.status === "draft"
  )
    extra.push(button("Edit campaign", "edit-content"));
  if (
    r.section === "access" &&
    recordPermission("edit_roles") &&
    record.id !== state.viewer.id
  )
    extra.push(button("Edit roles", "edit-roles"));
  const nextSteps =
    (!actions.length && !extra.length && !record.actionBlockReason) ||
    r.section === "catalogue" ||
    (r.section === "merchants" && r.tab === "details")
      ? ""
      : panel(
          "Next steps",
          `${record.actionBlockReason ? notice(record.actionBlockReason) : ""}<p class="small muted">${actions.length ? "Review the record before making a decision." : "Choose an action below."}</p><div class="action-stack">${actions.map(([key, a]) => button(a.label, "command", key === "approve_merchant", `data-key="${key}"`)).join("")}${extra.join("")}</div>`,
        );
  return `<div class="row between record-back">${link(`Back to ${s.title.toLowerCase()}`, r.section, "", { q: r.q, status: r.status, sort: r.sort, cursor: r.cursor }, "back-link")}${refreshTools()}</div><div class="detail-header"><span class="record-icon">${icon(s.icon)}</span><div><div class="eyebrow">${esc(s.title)}</div><h1>${esc(title(record))}</h1></div>${badge(recordStatus(r.section, record))}</div><nav class="tabs" aria-label="Record views">${tabs.map(([key, label]) => `<a href="${esc(routeUrl(r.section, r.id, { tab: key, q: r.q, status: r.status, sort: r.sort, cursor: r.cursor }))}" ${key === r.tab ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav><div class="detail-grid ${["catalogue","merchants"].includes(r.section) ? "wide-review" : ""}"><div>${record.escalatedAt ? notice("Escalated on " + date(record.escalatedAt)) : ""}${body}</div><aside class="stack">${nextSteps}${panel("Connected records", relatedLinks(record, data.stores))}${panel(
    "Record context",
    facts([
      ["Record ID", record.id],
      ["Created", date(record.createdAt)],
      ["Last updated", date(record.updatedAt)],
      ...(recordPermission("assign") ? [["Assigned to", record.assignedTo === state.viewer.id ? "You" : record.assignedToName || (record.assignedTo ? "Assigned" : "Unassigned")]] : []),
    ]),
  )}</aside></div>`;
}
function catalogueReview(data, actions) {
  const record = data.record;
  const mediaItems = (data.media || []).filter((m) => safeHttps(m.url));
  const primaryMedia = mediaItems[0];
  const primaryUrl = primaryMedia ? safeHttps(primaryMedia.url) : "";
  const primaryLabel = primaryMedia ? (primaryMedia.alt || primaryMedia.label || record.title || "Product photo") : "";

  const rawDesc = String(record.description || "");
  const sectionPattern = /\n{2}(Care instructions|Key Highlights|Product Specifications):\s*\n/g;
  const sectionMatches = [...rawDesc.matchAll(sectionPattern)];
  const legacySections = new Map();
  sectionMatches.forEach((match, index) => {
    const start = match.index + match[0].length;
    const end = sectionMatches[index + 1]?.index ?? rawDesc.length;
    legacySections.set(match[1], rawDesc.slice(start, end).trim());
  });
  const cleanDesc = sectionMatches.length ? rawDesc.slice(0, sectionMatches[0].index).trim() : rawDesc.trim();
  const legacyHighlights = (legacySections.get("Key Highlights") || "")
    .split(/\n/).map((line) => line.replace(/^\s*[•*-]\s*/, "").trim()).filter(Boolean);
  const legacySpecs = [];
  for (const line of (legacySections.get("Product Specifications") || "").split(/\n/)) {
    const match = line.match(/^\s*[•*-]\s*([^:]{1,80}):\s*(.+?)\s*$/);
    if (match) legacySpecs.push(`${match[1].trim()}: ${match[2].trim()}`);
  }
  const legacyCare = legacySections.get("Care instructions");
  if (legacyCare) legacySpecs.push(`Care instructions: ${legacyCare}`);
  const highlights = Array.isArray(record.highlights) && record.highlights.length
    ? record.highlights
    : legacyHighlights;
  const structuredSpecs = record.specifications && typeof record.specifications === "object" && !Array.isArray(record.specifications)
    ? Object.entries(record.specifications).map(([label, value]) => `${label}: ${value}`)
    : [];
  const parsedSpecs = structuredSpecs.length ? structuredSpecs : legacySpecs;

  return `
    <div class="catalogue-review-component">
      <!-- HERO ROW: PRODUCT PHOTO FIRST + PRIMARY SPECIFICATIONS & DECISION -->
      <div class="catalogue-hero-card">
        <div class="catalogue-photo-column">
          <div class="catalogue-main-photo-wrap">
            ${primaryUrl ? `
              <button type="button" class="catalogue-photo-expand-btn" data-action="image" data-url="${esc(primaryUrl)}" data-label="${esc(primaryLabel)}" title="View full photo">
                <img id="catalogue-active-hero-img" src="${esc(primaryUrl)}" alt="${esc(primaryLabel)}" class="catalogue-hero-img" />
                <div class="catalogue-photo-overlay">
                  <span>${icon("search")} View full photo</span>
                </div>
              </button>
            ` : `
              <div class="catalogue-photo-placeholder">
                <span class="catalogue-placeholder-icon">${icon("box")}</span>
                <span>No product photo supplied</span>
              </div>
            `}
          </div>
          ${mediaItems.length > 1 ? `
            <div class="catalogue-thumbs-strip">
              ${mediaItems.map((m, idx) => `
                <button type="button" class="catalogue-thumb-btn ${idx === 0 ? "active" : ""}" data-action="switch-catalogue-photo" data-url="${esc(safeHttps(m.url))}" data-label="${esc(m.alt || m.label || `Photo ${idx + 1}`)}" title="Preview photo ${idx + 1}">
                  <img src="${esc(safeHttps(m.url))}" alt="${esc(m.alt || m.label || `Photo ${idx + 1}`)}" />
                </button>
              `).join("")}
            </div>
          ` : ""}
          ${primaryUrl ? `
            <button type="button" class="btn ghost btn-sm catalogue-zoom-btn" data-action="image" data-url="${esc(primaryUrl)}" data-label="${esc(primaryLabel)}">
              ${icon("search")} View full photo
            </button>
          ` : ""}
        </div>

        <div class="catalogue-overview-column">
          <div class="catalogue-meta-row">
            <span class="catalogue-category-pill">${icon("tag")} ${esc(record.categoryName || "Category missing")}</span>
            ${badge(recordStatus("catalogue", record))}
          </div>

          <h2 class="catalogue-hero-title">${esc(title(record))}</h2>

          <div class="catalogue-merchant-row">
            <span class="muted">Merchant:</span>
            ${record.merchantId && allowed("merchants") ? `
              <a class="catalogue-merchant-link" href="${esc(routeUrl("merchants", record.merchantId))}">
                <strong>${esc(record.merchantName || record.merchantId)}</strong>
                ${icon("arrow")}
              </a>
            ` : `<strong>${esc(record.merchantName || "Unknown")}</strong>`}
            ${record.brand ? `<span class="catalogue-brand-badge">${esc(record.brand)}</span>` : ""}
            <span class="catalogue-condition-badge">${esc(human(record.condition || "Condition not supplied"))}</span>
          </div>

          <!-- Price & Stock Key Highlights Bar -->
          <div class="catalogue-price-stock-bar">
            <div class="catalogue-stat-block">
              <span class="catalogue-stat-label">Selling Price</span>
              <strong class="catalogue-stat-value price">${money(record.priceMinor)}</strong>
            </div>
            <div class="catalogue-stat-block">
              <span class="catalogue-stat-label">Available Stock</span>
              <strong class="catalogue-stat-value ${(record.stock ?? 0) > 0 ? "stock-ok" : "stock-out"}">
                ${esc(record.stock ?? "—")} units
              </strong>
            </div>
            <div class="catalogue-stat-block">
              <span class="catalogue-stat-label">Item Code / SKU</span>
              <span class="catalogue-stat-code">${esc(record.sku || "—")}</span>
            </div>
          </div>

          <!-- Quick Specifications Grid -->
          <div class="catalogue-quick-specs">
            <div class="catalogue-spec-item"><span class="muted">Weight:</span> <strong>${record.weightKg ? `${esc(record.weightKg)} kg` : "—"}</strong></div>
            <div class="catalogue-spec-item"><span class="muted">Dimensions:</span> <strong>${esc(record.dimensionsCm || "—")}</strong></div>
            <div class="catalogue-spec-item"><span class="muted">Return Policy:</span> <strong>${esc(human(record.returnPolicy || "Not supplied"))}</strong></div>
            <div class="catalogue-spec-item"><span class="muted">Warranty:</span> <strong>${esc(human(record.warranty || "Not supplied"))}</strong></div>
            <div class="catalogue-spec-item"><span class="muted">Submitted:</span> <strong>${date(record.submittedAt || record.createdAt)}</strong></div>
            ${record.rejectionReason ? `
              <div class="catalogue-spec-item full rejection"><span class="danger">Correction reason:</span> <strong class="danger">${esc(record.rejectionReason)}</strong></div>
            ` : ""}
          </div>

          <!-- Integrated Review Decision Box -->
          <div class="catalogue-decision-card">
            ${record.actionBlockReason ? notice(record.actionBlockReason) : ""}
            <div class="catalogue-decision-header">
              <strong>${icon("shield")} Listing decision</strong>
              <span class="small muted">${record.status === "pending_approval" ? "Review the photos, price and stock before publishing." : "Only published products appear in the shopper catalogue."}</span>
            </div>
            <div class="action-stack catalogue-review-actions">
              ${actions.map(([key, action]) => button(action.label, "command", key === "publish_product", `data-key="${key}"`)).join("")}
              ${actions.length === 0 ? `<p class="small muted">No moderation decisions are available for this listing in its current state.</p>` : ""}
            </div>
          </div>
        </div>
      </div>

      <!-- DETAILED SECTIONS IN SAME COMPONENT -->
      <div class="catalogue-details-sections">
        <!-- Section: Description & Highlights -->
        <div class="catalogue-section-card">
          <h3>Description & Highlights</h3>
          ${cleanDesc ? `<div class="catalogue-desc-body"><p>${esc(cleanDesc)}</p></div>` : ""}
          ${highlights.length ? `
            <div class="catalogue-highlights-box">
              <h4>Key Highlights</h4>
              <ul>
                ${highlights.map((h) => `<li>${esc(h)}</li>`).join("")}
              </ul>
            </div>
          ` : ""}
          ${parsedSpecs.length ? `
            <div class="catalogue-specs-chips">
              ${parsedSpecs.map((s) => `<span class="spec-chip">${esc(s)}</span>`).join("")}
            </div>
          ` : ""}
        </div>

        <!-- Section: Variants & Stock -->
        <div class="catalogue-section-card">
          <h3>Options and available stock</h3>
          ${simpleTable(
            ["Option", "Item code", "Price", "Available", "Reserved"],
            (data.variants || []).map((v) => [v.name, v.sku, money(v.priceMinor), v.available, v.reserved]),
          )}
        </div>

        <!-- Section: Submitted documents -->
        <div class="catalogue-section-card">
          <h3>Submitted documents</h3>
          ${(data.documents || []).length ? data.documents.map((d) => `<article class="document">${icon("file")}<div><strong>${esc(d.name)}</strong><small>${esc(d.type || "Submitted document")} · ${esc(date(d.createdAt))}</small></div>${button("Open", "document", false, `data-id="${esc(d.id)}"`)}</article>`).join("") : '<p class="small muted">No extra documents were supplied with this listing.</p>'}
        </div>

        <!-- Section: Activity History -->
        <div class="catalogue-section-card">
          <h3>Listing activity</h3>
          ${timeline(data.activity)}
        </div>
      </div>
    </div>
  `;
}
function merchantReview(data, actions, draft = "") {
  const record = data.record;
  const isAwaitingReview =
    ["in_review", "not_registered"].includes(record.registrationState) &&
    !["suspended", "rejected"].includes(record.sellingStatus);
  const isApproved =
    record.registrationState === "registered" &&
    record.sellingStatus === "active";
  const isSuspended = record.sellingStatus === "suspended";

  const docs = data.documents || [];
  const mediaItems = (data.media || []).filter((m) => safeHttps(m.url));

  return `
    <div class="merchant-review-component">
      <!-- HERO REVIEW CARD -->
      <div class="merchant-hero-card">
        <div class="merchant-hero-header">
          <div class="merchant-hero-brand">
            <span class="merchant-hero-icon">${icon("store")}</span>
            <div>
              <div class="merchant-hero-eyebrow">
                <span class="tag code">@${esc(record.storeSlug || record.id.slice(0, 8))}</span>
                ${record.registrationNumber ? `<span class="tag cac">CAC: ${esc(record.registrationNumber)}</span>` : ""}
              </div>
              <h2 class="merchant-hero-title">${esc(record.name || record.legalName || "Merchant")}</h2>
              ${allowed("catalogue") ? link("View products","catalogue","",{q:record.id},"text-link") : ""}
            </div>
          </div>
          <div class="merchant-hero-badges">
            ${recordPermission("assign") ? button("Assign operator","assign") : ""}
            ${badge(recordStatus("merchants", record))}
            <span class="tag ${isApproved ? "good" : isAwaitingReview ? "warn" : "muted"}">
              Selling: ${esc(human(record.sellingStatus || "pending_verification"))}
            </span>
          </div>
        </div>

        <!-- DECISION ACTION BANNER (When awaiting approval) -->
        ${isAwaitingReview ? `
          <div class="merchant-decision-hero">
            <div class="merchant-decision-copy">
              <span class="decision-eyebrow">${icon("shield")} MERCHANT APPLICATION</span>
              <h3>Review this application</h3>
              <p class="small muted">Check the business details and documents before approving this store.</p>
            </div>
            <div class="merchant-decision-actions">
              ${canAct("approve_merchant", record, state.viewer) ? button("Approve merchant", "command", true, 'data-key="approve_merchant"') : ""}
              ${canAct("reject_merchant", record, state.viewer) ? button("Return for corrections", "command", false, 'data-key="reject_merchant"') : ""}
            </div>
          </div>
        ` : isApproved ? `
          <div class="merchant-status-callout good">
            <span class="status-callout-icon">${icon("check")}</span>
            <div>
              <strong>Store is active</strong>
              <p class="small muted">The store is registered and can sell to shoppers.</p>
            </div>
            ${canAct("suspend_merchant", record, state.viewer) ? `<div class="action-wrap">${button("Suspend merchant", "command", false, 'data-key="suspend_merchant"')}</div>` : ""}
          </div>
        ` : isSuspended ? `
          <div class="merchant-status-callout warn">
            <span class="status-callout-icon">${icon("alert")}</span>
            <div>
              <strong>Merchant is suspended</strong>
              <p class="small muted">Storefront and product listings are hidden from shoppers.</p>
            </div>
            ${canAct("restore_merchant", record, state.viewer) ? `<div class="action-wrap">${button("Restore merchant", "command", true, 'data-key="restore_merchant"')}</div>` : ""}
          </div>
        ` : ""}
      </div>

      <!-- STRUCTURED DETAILS GRID -->
      <div class="merchant-cards-grid">
        <!-- Business & Legal Entity Card -->
        <div class="panel merchant-info-card">
          <div class="panel-head">
            <h2>${icon("file")} Business identity</h2>
          </div>
          <div class="panel-body">
            <dl class="merchant-facts-list">
              <div><dt>Business name</dt><dd><strong>${esc(record.name || "—")}</strong></dd></div>
              <div><dt>Legal entity name</dt><dd>${esc(record.legalName || record.name || "—")}</dd></div>
              <div><dt>CAC Registration</dt><dd>${record.registrationNumber ? `<span class="badge-cac">${esc(record.registrationNumber)}</span>` : '<span class="muted">Not provided</span>'}</dd></div>
              <div><dt>Registration state</dt><dd>${badge(recordStatus("merchants", record))}</dd></div>
              <div><dt>Storefront handle</dt><dd><code>@${esc(record.storeSlug || "—")}</code></dd></div>
            </dl>
          </div>
        </div>

        <!-- Contact & Operating Address Card -->
        <div class="panel merchant-info-card">
          <div class="panel-head">
            <h2>${icon("mail")} Contact & location</h2>
          </div>
          <div class="panel-body">
            <dl class="merchant-facts-list">
              <div><dt>Contact email</dt><dd>${record.email ? `<a class="contact-link" href="mailto:${esc(record.email)}">${icon("mail")} ${esc(record.email)}</a>` : "—"}</dd></div>
              <div><dt>Phone number</dt><dd>${record.phone ? `<a class="contact-link" href="tel:${esc(record.phone)}">${icon("phone")} ${esc(record.phone)}</a>` : "—"}</dd></div>
              <div><dt>Physical address</dt><dd>${esc(record.address || "—")}</dd></div>
              <div><dt>Registered date</dt><dd>${esc(date(record.createdAt))}</dd></div>
              <div><dt>Last submission</dt><dd>${esc(date(record.submittedAt || record.updatedAt))}</dd></div>
            </dl>
          </div>
        </div>
      </div>

      <!-- Verification Evidence & Documents -->
      <div class="panel merchant-evidence-card">
        <div class="panel-head">
          <h2>${icon("shield")} Verification documents & evidence</h2>
          <span class="muted small">${docs.length ? `${docs.length} document(s)` : "No documents on file"}</span>
        </div>
        <div class="panel-body">
          ${docs.length ? `
            <div class="merchant-docs-grid">
              ${docs.map((d) => `
                <article class="merchant-doc-item">
                  <div class="doc-icon-wrap">${icon("file")}</div>
                  <div class="doc-info">
                    <strong>${esc(d.name || "Document")}</strong>
                    <small class="muted">${esc(human(d.type || "verification"))} · ${esc(date(d.createdAt))}</small>
                  </div>
                  ${button("Open document", "document", false, `data-id="${esc(d.id)}"`)}
                </article>
              `).join("")}
            </div>
          ` : `
            <div class="notice">
              <span>No supporting documents are attached to this registration.</span>
            </div>
          `}
          ${mediaItems.length ? `
            <div class="merchant-media-section">
              <h4>Storefront photos</h4>
              ${media(mediaItems)}
            </div>
          ` : ""}
        </div>
      </div>

      <!-- Internal Notes & Activity Preview -->
      <div class="merchant-cards-grid">
        <div class="panel">
          <div class="panel-head">
            <h2>${icon("edit")} Internal notes</h2>
          </div>
          <div class="panel-body">
            <p class="small muted note-hint">Visible to authorized operators. Notes are retained in the permanent audit record.</p>
            ${timeline(data.notes)}
            ${recordPermission("add_note") ? `
              <form data-form="note" class="merchant-quick-note">
                ${textarea("note", "Add operator note", draft, 'required minlength="3" maxlength="2000" data-draft="note" placeholder="Add an internal note about this merchant or verification review..."')}
                ${errorSlot}
                <button class="btn primary" type="submit">Save note</button>
              </form>
            ` : ""}
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h2>${icon("clock")} Recent audit activity</h2>
          </div>
          <div class="panel-body">
            ${timeline((data.activity || []).slice(0, 8))}
          </div>
        </div>
      </div>
    </div>
  `;
}
function simpleTable(headings, rows) {
  return rows.length
    ? `<div class="table-scroll"><table><thead><tr>${headings.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((v) => `<td>${esc(v ?? "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
    : empty(
        "No records supplied",
        "Details will appear when they are recorded by the service.",
      );
}
async function pricingDialog(listing) {
  const actor = state.viewer.id;
  const generation = state.generation;
  const data = await state.api.request('/v1/admin/pricing');
  if (state.generation !== generation || dialog.open) return;
  if (state.viewer?.id !== actor || state.route.section !== 'settings') return;
  const rate = (name,label,bps,required=true) => field(name,label,bps == null ? '' : bps/100,'number',
    'min="0" max="100" step="0.01" ' + (required ? 'required' : ''));
  const scopeFields = listing
    ? select('reviewListing','Listings awaiting tax review',[['','Choose a listing or enter its scope below'],
        ...data.review.filter(p=>p.category_id).map(p=>[p.id,p.title+' · '+p.merchant+' · '+p.category])]) +
      field('merchantSlug','Merchant store handle (without @)','','text','required') +
      select('categoryId','Product category',data.categories.map(c=>[c.id,c.name+' · '+c.slug])) +
      field('productId','Product ID · clear to cover future uploads in this category') +
      select('treatment','Goods VAT treatment',['review','taxable','zero-rated','exempt']) +
      rate('goodsVat','Goods VAT (%) for taxable goods',null,false) +
      rate('commission','Commission override (%) · blank uses the default',null,false)
    : rate('commission','Merchant commission (%)',data.base.platformCommissionBps) +
      rate('delivery','VAT included in courier charge (%)',data.base.deliveryVatBps) +
      rate('feeVat','VAT included in commission (%)',data.base.commissionVatBps);
  showDialog(listing ? 'Merchant and product rules' : 'Marketplace pricing',
    `<form data-form="pricing-preview" data-scope="${listing?'listing':'platform'}">${scopeFields}
    ${field('effective','Effective time (WAT) · blank applies immediately','','datetime-local')}
    ${textarea('reason','Reason and approval reference','','required minlength="10" maxlength="500"')}
    ${formFoot('Preview change')}</form>` + panel('Recent pricing changes',simpleTable(
      ['Scope','Effective','Commission','Goods VAT','Reason'], data.changes.map(r=>[
        [r.merchant,r.category,r.product].filter(Boolean).join(' · ') || 'Marketplace',date(r.effective_at),
        r.commission_bps == null ? 'Default' : r.commission_bps/100+'%',r.treatment, r.reason]))));
  if (listing) {
    const form = dialog.querySelector('form');
    form.elements.treatment.onchange = () => {
      const taxable = form.elements.treatment.value === 'taxable';
      form.elements.goodsVat.required = taxable;
      form.elements.goodsVat.disabled = !taxable;
      form.elements.goodsVat.min = '0.01';
      if (!taxable) form.elements.goodsVat.value = '';
    };
    form.elements.treatment.onchange();
    form.elements.reviewListing.onchange = () => {
      const item = data.review.find(p=>p.id === form.elements.reviewListing.value);
      if (!item) return;
      form.elements.merchantSlug.value = item.merchant;
      form.elements.categoryId.value = item.category_id;
      form.elements.productId.value = item.id;
    };
  }
}

function renderSettings() {
  render(
    heading("settings") +
      (state.viewer.roles.includes('operations_admin') ? panel('Pricing and tax',
        `<p class="small muted note-hint">Preview commission and VAT changes before applying them to new orders.</p><div class="row">${button("Marketplace rates","platform-pricing",true)}${button("Merchant and product rules","listing-pricing")}</div>`) : '') +
      `<div class="detail-grid"><div class="stack">${panel(
        "Your workspace",
        `<form data-form="preferences">${select(
          "density",
          "Table density",
          [
            ["comfortable", "Comfortable"],
            ["compact", "Compact"],
          ],
          state.preferences.density,
        )}<p class="small muted">This display preference is saved on this browser only.</p>${errorSlot}<button type="submit" class="btn primary">Save preference</button></form>`,
      )}${panel(
        "Session security",
        `${facts([
          ["Signed in as", state.viewer.email],
          [
            "Staff roles",
            state.viewer.roles
              .filter((r) => Object.hasOwn(ROLES, r))
              .map((r) => ROLES[r])
              .join(", "),
          ],
        ])}<div class="action-stack">${button("Manage authenticator", "mfa")}${button("Sign out of all sessions", "sign-out-all")}${button("Sign out", "sign-out")}</div>`,
      )}${panel("Connected services", `<p class="small muted">Connection status is checked on request.</p><div class="service-row"><span>Core API</span><span class="mono">${esc(new URL(state.config.apiUrl).host)}</span></div><div class="service-row"><span>Identity provider</span><span class="mono">${esc(new URL(state.config.supabaseUrl).host)}</span></div><div id="service-status"></div><div class="action-stack">${button("Check connections", "connections")}</div>`)}</div><aside class="stack">${panel(
        "Access & responsibilities",
        `<ul class="help-list">${state.viewer.roles
          .filter((r) => Object.hasOwn(ROLES, r))
          .map(
            (r) =>
              `<li><strong>${esc(ROLES[r])}</strong><p class="muted">${esc({ operations_admin: "Marketplace reviews and operational exceptions.", catalogue_moderator: "Product review and publication decisions.", support_agent: "Customer conversations, returns, and disputes.", finance_reviewer: "Payouts, refunds, and reconciliation.", security_admin: "Staff access and merchant identity review." }[r])}</p></li>`,
          )
          .join("")}</ul>`,
      )}${panel("Need more access?", `<p class="small muted">Contact your workspace security administrator. Roles and record permissions are verified by the service for every request.</p>`)}</aside></div>`,
  );
}
function commandDialog(key) {
  const record = state.data?.record,
    a = ACTIONS[key];
  if (!canAct(key, record, state.viewer)) {
    toast("This action is not available. Refresh the record.", true);
    return;
  }
  const isVerify = key === "approve_merchant";

  const correctionGuidance = key === "reject_product"
    ? `<div class="notice"><span>Tell the merchant which field needs attention and how to correct it.</span></div><div class="field"><label for="note">What needs to change? This message goes directly to ${esc(record.merchantName || "the merchant")}.</label><textarea id="note" name="note" required minlength="10" maxlength="500" placeholder="Example: Replace the first photo with a square, well-lit image showing the full product. The current image is cropped and the item code does not match the colour listed."></textarea></div>`
    : textarea("note", "Decision reason", "", 'required minlength="10" maxlength="500"');
  showDialog(
    a.label,
    `<form data-form="modal-command"><p class="small muted">${esc(title(record))} · ${esc(record.reference || record.id)}</p>${notice(a.impact)}${
      key === "confirm_delivery"
        ? '<div class="field"><label for="delivery-proof">Private courier proof link</label><input type="url" name="deliveryEvidenceUrl" id="delivery-proof" required pattern="https://.+" maxlength="2000"></div>'
        : key === "resolve_dispute"
        ? select(
            "outcome",
            "Decision",
            [
              ["", "Select an outcome"],
              ["resolved_buyer", "Resolve in favour of customer"],
              ["resolved_merchant", "Resolve in favour of merchant"],
            ],
            "",
            "required",
          )
        : ""
    }${correctionGuidance}<label class="check"><input type="checkbox" name="confirmed" required> ${isVerify ? "Confirm immediate verification and merchant activation." : "I reviewed this record and confirm this decision."}</label>${formFoot(a.label)}</form>`,
    { kind: "command", key, record, section: state.route.section },
  );
}
// WAT is UTC+1 all year. Keep scheduled changes consistent across operator time zones.
const lagosInput = value => value ? new Date(Date.parse(value) + 3600000).toISOString().slice(0,16) : "";
const fromLagosInput = value => new Date(value + "+01:00").toISOString();

async function findCampaignProducts(form) {
  const results = form.querySelector("#campaign-results");
  const submit = form.querySelector("button");
  if (submit.disabled) return;
  const query = form.querySelector("input").value.trim();
  submit.disabled = true;
  results.textContent = "Searching the catalogue…";
  try {
    const { items } = await state.api.request("/v1/catalog/products?pageSize=8" +
      (query ? "&q=" + encodeURIComponent(query) : ""));
    if (!form.isConnected) return;
    results.innerHTML = items.map(product => {
      const photos = (product.media || []).filter(m => m.mediaType === "image" && safeHttps(m.mediaUrl));
      return `<div class="picker-result"><strong>${esc(product.title)}</strong> · ${esc(product.merchantName)}
        <div class="row">
          ${button("Use product", "pick-destination", false, `data-type="product" data-id="${esc(product.id)}" data-name="${esc(product.title)}"`)}
          ${button("Use merchant", "pick-destination", false, `data-type="merchant" data-id="${esc(product.merchantId)}" data-name="${esc(product.merchantName)}"`)}
        </div><div class="row">${photos.map(m => `<button class="btn" type="button" data-action="pick-photo"
          data-url="${esc(m.mediaUrl)}" data-alt="${esc(m.altText || product.title)}">
          <img src="${esc(m.mediaUrl)}" alt="${esc(m.altText || product.title)}">Use photo</button>`).join("") ||
          "No registered photo. Choose one from another product."}</div></div>`;
    }).join("") || "No products found. Try a different name.";
  } catch (err) {
    results.textContent = errorMessage(err);
  } finally {
    submit.disabled = false;
  }
}

function contentDialog(edit = false) {
  if (edit ? !recordPermission("edit_content") : !permitted("content:create"))
    return;
  const record = edit ? state.data.record : {};
  showDialog(
    edit ? "Edit campaign" : "Create campaign",
    `<form data-form="campaign-search" class="picker">
      <div class="field"><label for="product-query">Find a published product</label>
      <div class="row"><input id="product-query" type="search" placeholder="Search by product name" maxlength="100">
      <button type="submit" class="btn">Find</button></div></div>
      <div role="status" class="small muted" id="campaign-results">Choose a destination and a registered photo from the catalogue.</div>
    </form>
    <form data-form="modal-content"><p class="small muted note-hint">Save a draft, then review it before publication. Times are in West Africa Time (WAT).</p>${field("title", "Campaign title", record.title, "text", 'required maxlength="100"')}${select("placement", "Placement", ["home_hero", "home_collection", "category_feature"], record.placement)}<div class="form-grid">${select("targetType", "Destination", ["product", "merchant", "category"], record.targetType)}${field("targetId", "Destination ID", record.targetId, "text", 'required maxlength="200"')}</div><p id="chosen-target" role="status" class="small muted"></p>${field("imageUrl", "Registered image URL", record.imageUrl, "url", 'required placeholder="https://…"')}${field("altText", "Image description", record.altText, "text", 'required maxlength="180"')}<div class="form-grid">${field("startsAt", "Starts", lagosInput(record.startsAt), "datetime-local", "required")}${field("endsAt", "Ends", lagosInput(record.endsAt), "datetime-local", "required")}</div>${field("priority", "Display priority", record.priority ?? 0, "number", 'required min="0" max="100" step="1"')}${formFoot("Save draft")}</form>`,
    { kind: "content", record, edit },
  );
}
function roleFields(selected = []) {
  return `<fieldset class="role-options"><legend>Staff roles</legend>${Object.entries(
    ROLES,
  )
    .map(
      ([key, label]) =>
        `<label class="check"><input type="checkbox" name="roles" value="${key}" ${selected.includes(key) ? "checked" : ""}>${label}</label>`,
    )
    .join("")}</fieldset>`;
}
function accessDialog(edit = false) {
  if (edit ? !recordPermission("edit_roles") : !permitted("access:invite"))
    return;
  const record = edit ? state.data.record : {};
  if (edit && record.id === state.viewer.id) return;
  showDialog(
    edit ? "Edit staff roles" : "Invite an operator",
    `<form data-form="modal-access">${edit ? `<p>${esc(record.email)}</p>` : field("email", "Work email", "", "email", 'required autocomplete="email" maxlength="254"')}${roleFields(record.roles)}${textarea("note", "Reason for access", "", 'required minlength="10" maxlength="500"')}<p class="small muted">${edit ? "Changes take effect after the service confirms them." : "An invitation email will be sent to this operator. They must authenticate before accessing the workspace."}</p>${formFoot(edit ? "Save roles" : "Send invitation")}</form>`,
    { kind: "access", record, edit },
  );
}
async function assignmentDialog() {
  if (!recordPermission("assign")) return;
  const record = state.data.record,
    section = state.route.section;
  showDialog(
    "Assign operator",
    '<p role="status">Loading eligible operators…</p>',
  );
  const revision = modalRevision;
  try {
    const data = await state.api.request(
      `/v1/admin/${section}/${encodeURIComponent(record.id)}/assignees`,
    );
    if (!dialog.open || revision !== modalRevision) return;
    if (!Array.isArray(data.items))
      throw new Error("The operator list could not be read.");
    showDialog(
      "Assign operator",
      `<form data-form="modal-assign">${select("assigneeId", "Operator", [["", "Select an operator"], ...data.items.map((i) => [i.id, i.name || i.email])], record.assignedTo || "", "required")}${textarea("note", "Handoff note", "", 'required minlength="3" maxlength="500"')}${formFoot("Assign operator")}</form>`,
      { kind: "assign", record, section },
    );
  } catch (error) {
    if (dialog.open && revision === modalRevision)
      showDialog(
        "Assignment unavailable",
        notice(errorMessage(error), "error") + button("Close", "close-dialog"),
      );
  }
}
function searchDialog() {
  showDialog(
    "Search or go to a page",
    `<form data-form="search"><div class="row">${field("query", "Search records", "", "search", 'required minlength="2" maxlength="200" autofocus')}<button class="btn primary" type="submit">Search</button></div>${select(
      "section",
      "Search in",
      Object.entries(SECTIONS)
        .filter(
          ([key]) => allowed(key) && !["overview", "settings"].includes(key),
        )
        .map(([key, s]) => [key, s.title]),
      allowed(state.route.section) &&
        !["overview", "settings"].includes(state.route.section)
        ? state.route.section
        : allowed("orders") ? "orders" : "",
    )}<p class="small muted">Enter a name, email, reference or record ID.</p></form><div class="quick-links">${Object.entries(
      SECTIONS,
    )
      .filter(([key]) => allowed(key))
      .map(([key, s]) => `<a class="quick-link" href="${routeUrl(key)}">${icon(s.icon)}${esc(s.title)}</a>`)
      .join("")}</div>`,
  );
}
const requests = new WeakMap();
const pendingRequests = new Map();
async function mutate(form, descriptor, message) {
  if (state.busy) return;
  const signature = JSON.stringify({
    actor: state.viewer.id,
    path: descriptor.path,
    body: descriptor.body,
    version: descriptor.version,
  });
  const request = requests.get(form) ||
    pendingRequests.get(signature) || {
      ...descriptor,
      key: crypto.randomUUID(),
    };
  requests.set(form, request);
  pendingRequests.set(signature, request);
  state.busy = true;
  const submit = form.querySelector('[type="submit"]');
  const label = submit.textContent;
  submit.disabled = true;
  submit.textContent = "Submitting…";
  const controls = [...form.querySelectorAll("input,textarea,select")];
  controls.forEach((el) => (el.disabled = true));
  try {
    await state.api.request(request.path, {
      method: request.method || "POST",
      body: request.body,
      key: request.key,
      version: request.version,
    });
    requests.delete(form);
    pendingRequests.delete(signature);
    state.busy = false;
    dialog.close();
    if (request.draftKey) state.drafts.delete(request.draftKey);
    state.notice = message;
    await loadRoute({ focus: false });
    toast(message);
  } catch (error) {
    const unknown =
      error.code === "NETWORK_ERROR" ||
      error.code === "INVALID_RESPONSE" ||
      error.status >= 500;
    if (!unknown) {
      requests.delete(form);
      pendingRequests.delete(signature);
    }
    controls.forEach((el) => (el.disabled = unknown));
    formError(
      form,
      new Error(
        `${errorMessage(error)}${unknown ? " The outcome is not yet confirmed. Retry submits the same request safely; fields are locked until it is resolved." : ""}`,
      ),
    );
    if (error.status === 409 || error.status === 412) {
      submit.disabled = true;
      submit.textContent = "Refresh required";
    } else {
      submit.disabled = false;
      submit.textContent = unknown ? "Retry same request" : label;
    }
    state.busy = false;
  }
}
function exportPage() {
  const items = state.data?.items;
  if (!items?.length) return;
  const rows = state.route.section === "customers" ? [
    ["Customer ID", "Name", "Email", "Phone", "Status", "Orders", "Order value (kobo)", "Joined"],
    ...items.map(r => [r.id, r.name, r.email, r.phone, r.status, r.orderCount, r.totalMinor, r.createdAt]),
  ] : [
    [
      "Record ID",
      "Name",
      "Status",
      "Related party",
      "Amount (kobo)",
      "Updated",
    ],
    ...items.map((r) => [
      r.id,
      title(r),
      recordStatus(state.route.section, r),
      r.merchantName || r.customerName || r.email || r.actorName,
      r.amountMinor ?? r.totalMinor ?? r.priceMinor,
      r.updatedAt || r.createdAt,
    ]),
  ];
  const blob = new Blob(
    ["\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${state.route.section}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("The current page was exported.");
}
async function openDocument(id) {
  const r = state.route;
  showDialog(
    "Secure document",
    '<p role="status">Requesting document access…</p>',
  );
  const revision = modalRevision;
  try {
    const data = await state.api.request(
      `/v1/admin/${r.section}/${encodeURIComponent(r.id)}/documents/${encodeURIComponent(id)}/access`,
    );
    const url = safeHttps(data.url);
    if (!url)
      throw new Error("The document service did not return a secure URL.");
    if (!dialog.open || revision !== modalRevision) return;
    showDialog(
      "Secure document",
      `<p class="small muted">${esc(data.name || "Submitted document")}</p><p class="small muted note-hint">${data.expiresAt ? `This access link expires ${esc(date(data.expiresAt))}.` : 'This evidence opens at the external address supplied with the record.'} Close the document when your review is complete.</p><a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open document ${icon("arrow")}</a>`,
    );
  } catch (error) {
    if (dialog.open && revision === modalRevision)
      showDialog(
        "Document unavailable",
        notice(errorMessage(error), "error") + button("Close", "close-dialog"),
      );
  }
}
async function checkConnections(node = document.querySelector("#service-status")) {
  if (!node || node.getAttribute("aria-busy") === "true") return;
  node.setAttribute("aria-busy", "true");
  node.setAttribute("aria-live", "polite");
  node.innerHTML = '<p role="status">Checking connections…</p>';
  try {
    const data = await state.api.request("/v1/admin/services");
    node.innerHTML =
      (data.services || [])
        .map(
          (s) =>
            `<div class="service-row"><span>${esc(s.name)}${s.lastCheckedAt ? `<small>Last success · ${esc(date(s.lastCheckedAt))}</small>` : ""}</span>${badge(s.status)}</div>`,
        )
        .join("") ||
      '<p class="small muted">No service status was supplied.</p>';
  } catch (error) {
    node.innerHTML = notice(errorMessage(error), "error");
  } finally {
    node.removeAttribute("aria-busy");
  }
}
document.addEventListener("input", (event) => {
  const key = event.target.dataset.draft;
  if (key)
    state.drafts.set(
      `${state.route.section}/${state.route.id}/${key}`,
      event.target.value,
    );
});
document.addEventListener("keydown", (event) => {
  if (
    (event.metaKey || event.ctrlKey) &&
    event.key.toLowerCase() === "k" &&
    state.viewer && !dialog.open && !document.querySelector("#sidebar.open")
  ) {
    event.preventDefault();
    if (!state.busy) searchDialog();
  }
  if (event.key === "Escape") setMenu(false);
  const sidebar = document.querySelector("#sidebar.open");
  if (event.key === "Tab" && sidebar && !dialog.open) {
    const controls = [
      ...sidebar.querySelectorAll("a[href],button:not(:disabled)"),
    ];
    const first = controls[0],
      last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});
function setMenu(open) {
  const wasOpen = document
    .querySelector("#sidebar")
    ?.classList.contains("open");
  document.querySelector("#sidebar")?.classList.toggle("open", open);
  const workspace = document.querySelector(".workspace");
  if (workspace) workspace.inert = open;
  document
    .querySelector('[data-action="menu"]')
    ?.setAttribute("aria-expanded", String(open));
  if (open) document.querySelector("#sidebar .mobile-menu")?.focus();
  else if (wasOpen) document.querySelector('[data-action="menu"]')?.focus();
}
window.addEventListener("resize", () => {
  if (window.innerWidth > 760) setMenu(false);
});
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("visibilitychange", () => {
    if (
      document.visibilityState === "visible" &&
      state.route?.section === "overview" &&
      state.viewer &&
      !state.busy &&
      !dialog?.open
    ) {
      void loadRoute({ focus: false });
    }
  });
}
document.addEventListener("change", async (event) => {
  if (event.target.id === "targetType") {
    const form = event.target.form;
    const target = form.elements.targetId;
    const status = form.querySelector("#chosen-target");
    status.textContent = "";
    target.closest(".field").outerHTML = field("targetId", "Destination ID", "", "text", "required");
    if (event.target.value !== "category") return;
    const input = form.elements.targetId;
    try {
      const categories = await state.api.request("/v1/catalog/categories");
      if (input.isConnected && !input.value && event.target.value === "category") {
        input.closest(".field").outerHTML = select("targetId", "Category",
          [["", "Choose a category"], ...categories.map(c => [c.id, c.name + " · " + c.slug])], "", "required");
      }
    } catch {
      if (input.isConnected) status.textContent = "Category list unavailable. Enter a category ID or try again.";
    }
  }
  if (event.target.id === "targetId") dialog.querySelector("#chosen-target").textContent = "";
  if (event.target.id === "period" && state.data?.orderDays) {
    state.period = event.target.value === "30" ? 30 : 7;
    document.querySelector("#order-chart").innerHTML = orderChart(state.data.orderDays);
  }
});
document.addEventListener("click", async (event) => {
  if (state.busy && event.target.closest('a[href^="#"]')) {
    event.preventDefault();
    toast("Wait for the current request to finish.");
    return;
  }
  const anchor = event.target.closest('a[href^="#/"]');
  if (anchor && !event.ctrlKey && !event.metaKey) {
    if (dialog.open) closeDialog();
    setMenu(false);
    if (anchor.hash === location.hash) {
      event.preventDefault();
      if (state.viewer) await loadRoute();
    }
  }
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  try {
    if (state.busy && action !== "menu-close") return;
    if (action === "close-dialog") closeDialog();
    else if (action === "refresh") await loadRoute();
    else if (action === "menu")
      setMenu(!document.querySelector("#sidebar").classList.contains("open"));
    else if (action === "menu-close") setMenu(false);
    else if (action === "platform-pricing" || action === "listing-pricing") await pricingDialog(action === "listing-pricing");
    else if (action === "search") searchDialog();
    else if (action === "queue") await queueDialog();
    else if (action === "rail") {
      state.collapsed = !state.collapsed;
      document.body.dataset.collapsed = String(state.collapsed);
      target.setAttribute("aria-expanded", String(!state.collapsed));
    } else if (action === "health") {
      showDialog("System health", `<div id="health-results"></div>
        <div class="dialog-foot">${button("Refresh", "health-refresh", true)}${link("Settings", "settings")}</div>`);
      await checkConnections(dialog.querySelector("#health-results"));
    } else if (action === "health-refresh") await checkConnections(dialog.querySelector("#health-results"));
    else if (action === "toggle-password") {
      const input = document.getElementById("password");
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      target.textContent = show ? "Hide" : "Show";
      target.setAttribute("aria-label", show ? "Hide password" : "Show password");
    }
    else if (action === "command") commandDialog(target.dataset.key);
    else if (action === "pick-destination" || action === "pick-photo") {
      const fields = dialog.querySelector('[data-form="modal-content"]').elements;
      if (action === "pick-destination") {
        fields.targetType.value = target.dataset.type;
        fields.targetType.dispatchEvent(new Event("change", { bubbles:true }));
        fields.targetId.value = target.dataset.id;
        dialog.querySelector("#chosen-target").textContent = "Selected " + target.dataset.type + " · " + target.dataset.name;
        fields.targetId.focus();
      } else {
        fields.imageUrl.value = target.dataset.url;
        fields.altText.value = target.dataset.alt;
        fields.altText.focus();
      }
    }
    else if (action === "create-content") contentDialog();
    else if (action === "edit-content") contentDialog(true);
    else if (action === "invite") accessDialog();
    else if (action === "edit-roles") accessDialog(true);
    else if (action === "assign") await assignmentDialog();
    else if (action === "export") exportPage();
    else if (action === "document") await openDocument(target.dataset.id);
    else if (action === "image") {
      const url = safeHttps(target.dataset.url);
      if (url)
        showDialog(
          target.dataset.label,
          `<img class="image-preview" src="${esc(url)}" alt="${esc(target.dataset.label)}">`,
        );
    } else if (action === "switch-catalogue-photo") {
      const heroImg = document.querySelector("#catalogue-active-hero-img");
      const expandBtn = document.querySelector(".catalogue-photo-expand-btn");
      const zoomBtn = document.querySelector(".catalogue-zoom-btn");
      const newUrl = safeHttps(target.dataset.url);
      const newLabel = target.dataset.label || "Product photo";
      if (heroImg && newUrl) {
        heroImg.src = newUrl;
        heroImg.alt = newLabel;
        if (expandBtn) {
          expandBtn.dataset.url = newUrl;
          expandBtn.dataset.label = newLabel;
        }
        if (zoomBtn) {
          zoomBtn.dataset.url = newUrl;
          zoomBtn.dataset.label = newLabel;
        }
        document.querySelectorAll(".catalogue-thumb-btn").forEach((b) => b.classList.remove("active"));
        target.closest(".catalogue-thumb-btn")?.classList.add("active");
      }
    } else if (action === "connections") await checkConnections();
    else if (action === "sign-out" && !state.viewer) await endSession();
    else if (action === "sign-out" || action === "sign-out-all")
      showDialog(
        "Sign out",
        `<form data-form="sign-out"><p>${action === "sign-out-all" ? "Sign out of this workspace and all other sessions for this account?" : "Sign out of this workspace? Unsaved notes and replies will be discarded."}</p>${formFoot("Sign out")}</form>`,
        { scope: action === "sign-out-all" ? "global" : "local" },
      );
    else if (action === "mfa") await mfaDialog();
    else if (action === "enroll-mfa") await enrollMfa();
    else if (action === "retry-boot") await boot();
    else if (action === "retry-identity") await establishIdentity();
  } catch (error) {
    toast(errorMessage(error), true);
  }
});
document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!form.dataset.form) return;
  event.preventDefault();
  const kind = form.dataset.form;
  const values = Object.fromEntries(new FormData(form));
  try {
    if (requests.has(form)) {
      await mutate(
        form,
        requests.get(form),
        "The service confirmed your request.",
      );
      return;
    }
    if (kind === "campaign-search") return await findCampaignProducts(form);
    if (kind === 'pricing-preview') {
      const bps = v => v ? Math.round(Number(v)*100) : null;
      const listing = form.dataset.scope === 'listing';
      const body = {scope:form.dataset.scope,commissionBps:bps(values.commission),deliveryVatBps:bps(values.delivery),
        commissionVatBps:bps(values.feeVat), treatment:values.treatment || null,
        goodsVatBps:listing && ['zero-rated','exempt'].includes(values.treatment) ? 0 : bps(values.goodsVat),
        reason:values.reason,effectiveAt:values.effective ? fromLagosInput(values.effective) : null};
      if (listing) Object.assign(body,{merchantSlug:values.merchantSlug.trim(), categoryId:values.categoryId,
        productId:values.productId.trim() || undefined});
      const submit = form.querySelector('[type="submit"]');
      if (submit.disabled) return;
      const controls = [...form.elements].filter(control => !control.disabled);
      for (const control of controls) control.disabled = true;
      let result;
      try {
        result = await state.api.request('/v1/admin/pricing/preview',{method:'POST',key:crypto.randomUUID(),body});
      } finally {
        for (const control of controls) control.disabled = false;
      }
      if (!form.isConnected || !dialog.open) return;
      showDialog('Confirm pricing change',simpleTable(['₦10,750 sale','Current','Proposed'],[
        ['Merchant proceeds',money(result.current.proceeds),money(result.proposed.proceeds)],
        ['Included goods VAT',money(result.current.vat),money(result.proposed.vat)]]) +
        facts([['Commission',values.commission ? values.commission+'%' : 'Inherited'],
          ...(listing ? [['Merchant',values.merchantSlug],['Category',form.elements.categoryId.selectedOptions[0].text],
            ['Product',values.productId || 'All products in this category'],['VAT treatment',human(values.treatment)],
            ['Goods VAT',body.goodsVatBps == null ? 'Awaiting review' : body.goodsVatBps/100+'%']]
            : [['Delivery VAT',values.delivery+'%'],['Commission VAT',values.feeVat+'%']]),
          ['Effective',body.effectiveAt ? date(body.effectiveAt) : 'Immediately'],['Reason',values.reason]]) +
        '<form data-form="pricing-activate">'+formFoot('Confirm change')+'</form>',{...body,revision:result.revision});
      return;
    }
    if (kind === 'pricing-activate') {
      await mutate(form,{path:'/v1/admin/pricing/activate',body:modalTask},'Pricing change recorded.');
      return;
    }
    if (kind === "accept-invitation") {
      const submit=form.querySelector('[type="submit"]'); submit.disabled=true;
      try {const {error}=await state.auth.verifyOtp({token_hash:invitationToken,type:'magiclink'});if(error)throw new Error('This invitation link is invalid or expired. Ask your administrator for a new invitation.');invitationToken=null;history.replaceState(null,'','#/overview');await establishIdentity();}finally{submit.disabled=false;}
      return;
    }
    if (kind === "filter") {
      const destination = routeUrl(state.route.section, "", {
        q: values.q.trim(),
        status: values.status,
        sort: values.sort,
      });
      if (location.hash === destination) await loadRoute();
      else location.hash = destination;
      return;
    }
    if (kind === "search") {
      dialog.close();
      location.hash = routeUrl(values.section, "", { q: values.query.trim() });
      return;
    }
    if (kind === "preferences") {
      localStorage.setItem(
        "sfbf-admin-preferences",
        JSON.stringify({ density: values.density }),
      );
      state.preferences.density = values.density;
      document.body.dataset.density = values.density;
      toast("Display preference saved.");
      return;
    }
    if (kind === "sign-in" || kind === "recover" || kind === "reset-password") {
      await submitAuth(form, kind, values);
      return;
    }
    if (kind === "mfa-verify") {
      await verifyMfa(form, values);
      return;
    }
    if (kind === "sign-out") {
      await endSession(modalTask.scope);
      return;
    }
    if (!state.viewer) throw new Error("Sign in to continue.");
    if (kind === "modal-command") {
      const task = modalTask,
        a = ACTIONS[task.key];
      if (!canAct(task.key, task.record, state.viewer))
        throw new Error("This action is no longer available.");
      if (values.note.trim().length < 10)
        throw new Error("Give a reason of at least 10 characters.");
      await mutate(
        form,
        {
          path: a.path(task.record),
          body: a.body({ ...values, note: values.note.trim() }),
          version: task.record.version,
        },
        `${a.label} · Saved`,
      );
    } else if (kind === "reply" || kind === "note") {
      const record = state.data.record,
        r = state.route,
        key = kind === "reply" ? "reply_ticket" : "add_note";
      if (!recordPermission(key))
        throw new Error("You do not have permission for this action.");
      const content = (kind === "reply" ? values.message : values.note).trim();
      if (content.length < (kind === "reply" ? 1 : 3))
        throw new Error("Enter a message before submitting.");
      const path =
        kind === "reply"
          ? `/v1/customer-care/tickets/${encodeURIComponent(record.id)}/agent-messages`
          : `/v1/admin/${r.section}/${encodeURIComponent(record.id)}/notes`;
      await mutate(
        form,
        {
          path,
          body: kind === "reply" ? { message: content } : { note: content },
          version: record.version,
          draftKey: `${r.section}/${r.id}/${kind}`,
        },
        kind === "reply"
          ? "Reply sent to the customer."
          : "Internal note saved.",
      );
    } else if (kind === "modal-content") {
      const task = modalTask;
      if (!safeHttps(values.imageUrl))
        throw new Error("Use an HTTPS image URL.");
      if (new Date(values.endsAt) <= new Date(values.startsAt))
        throw new Error("The end date must be after the start date.");
      if (
        !values.title.trim() ||
        !values.targetId.trim() ||
        !values.altText.trim()
      )
        throw new Error(
          "Complete the title, destination, and image description.",
        );
      await mutate(
        form,
        {
          path: `/v1/admin/content${task.edit ? `/${encodeURIComponent(task.record.id)}` : ""}`,
          method: task.edit ? "PATCH" : "POST",
          version: task.record.version,
          body: {
            ...values,
            title: values.title.trim(),
            targetId: values.targetId.trim(),
            altText: values.altText.trim(),
            priority: Number(values.priority),
            startsAt: fromLagosInput(values.startsAt),
            endsAt: fromLagosInput(values.endsAt),
          },
        },
        "Campaign draft saved.",
      );
    } else if (kind === "modal-access") {
      const task = modalTask,
        roles = new FormData(form).getAll("roles");
      if (!roles.length) throw new Error("Choose at least one staff role.");
      if (values.note.trim().length < 10)
        throw new Error("Give an access reason of at least 10 characters.");
      await mutate(
        form,
        {
          path: task.edit
            ? `/v1/admin/access/${encodeURIComponent(task.record.id)}/roles`
            : "/v1/admin/access/invitations",
          version: task.record.version,
          body: {
            ...(task.edit ? {} : { email: values.email.trim() }),
            roles,
            note: values.note.trim(),
          },
        },
        task.edit ? "Staff roles updated." : "Invitation queued for email delivery.",
      );
    } else if (kind === "modal-assign") {
      const task = modalTask;
      if (values.note.trim().length < 3)
        throw new Error("Enter a handoff note.");
      await mutate(
        form,
        {
          path: `/v1/admin/${task.section}/${encodeURIComponent(task.record.id)}/assign`,
          version: task.record.version,
          body: { assigneeId: values.assigneeId, note: values.note.trim() },
        },
        "Operator assigned.",
      );
    }
  } catch (error) {
    formError(form, error);
  }
});
window.addEventListener("hashchange", () => {
  if (state.busy) {
    history.replaceState(
      null,
      "",
      routeUrl(state.route.section, state.route.id, {
        tab: state.route.tab,
        q: state.route.q,
        status: state.route.status,
        sort: state.route.sort,
        cursor: state.route.cursor,
      }),
    );
    return;
  }
  if (state.viewer) {
    if (dialog.open && !state.busy) dialog.close();
    loadRoute();
  } else if (state.auth)
    authPage(location.hash === "#/recover" ? "recover" : "sign-in");
});
window.addEventListener("beforeunload", (event) => {
  if (
    state.busy ||
    pendingRequests.size ||
    [...state.drafts.values()].some((v) => v.trim())
  ) {
    event.preventDefault();
    event.returnValue = "";
  }
});
function authPage(mode = "sign-in", message = "") {
  state.controller?.abort();
  ++state.generation;
  state.data = null;
  clearTimeout(state.overviewTimer);
  const recover = mode === "recover",
    reset = mode === "reset-password";
  document.title = `${recover ? "Recover access" : reset ? "Reset password" : "Sign in"} · SellFastBuyFast`;
  const heading = recover ? "Reset your password" : reset ? "Choose a new password" : "Staff sign in";
  const help = recover ? "Enter your work email to request a reset link." :
    reset ? "Choose a unique password with at least 12 characters." : "Use your work email to access the admin portal.";
  app.innerHTML = `<main id="main" class="auth">
    <section class="auth-story" aria-label="SellFastBuyFast operations">
      <img src="assets/sellfastbuyfast-logo-white.png" alt="SellFastBuyFast" class="auth-logo-big">
      <div class="auth-copy">
        <h1>Marketplace<br><em>operations</em></h1>
        <div class="product-arches" aria-hidden="true">
          <img src="assets/product-smartwatch-arch.jpg" alt="">
          <img src="assets/product-handbag-arch.jpg" alt="">
          <img src="assets/product-perfume-arch.jpg" alt="">
        </div>
      </div>
      <div class="auth-footer">${icon("shield")} Staff access only</div>
    </section>
    <section class="auth-form-side">
      <div class="auth-card">
        <img src="assets/sellfastbuyfast-logo.png" alt="SellFastBuyFast" class="auth-card-logo">
        <h2>${heading}</h2><p>${help}</p>
        ${message ? notice(message) : ""}
        <form data-form="${mode}">
          ${reset ? "" : field("email","Work email","","email",'required autocomplete="username" maxlength="254" placeholder="you@company.com"')}
          ${recover ? "" : `<div class="password-control">
            ${field("password",reset ? "New password" : "Password","","password",
              `required autocomplete="${reset ? "new-password" : "current-password"}" ${reset ? 'minlength="12"' : ""}`)}
            <button type="button" data-action="toggle-password" aria-label="Show password">Show</button>
          </div>`}
          ${reset ? field("confirmPassword","Confirm new password","","password",'required autocomplete="new-password" minlength="12"') : ""}
          ${errorSlot}
          <button class="btn primary" type="submit">${recover ? "Send recovery email" : reset ? "Update password" : "Sign in"} ${icon("arrow")}</button>
        </form>
        <div class="auth-note">${recover || reset ? '<a href="#/sign-in">Back to sign in</a>' : '<a href="#/recover">Forgot your password?</a>'}
          <p>Need access? Ask your team administrator for a staff invitation.</p>
        </div>
      </div>
    </section>
  </main>`;
}
async function submitAuth(form, mode, values) {
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    if (mode === "recover") {
      const { error } = await state.auth.resetPasswordForEmail(
        values.email.trim(),
        { redirectTo: `${location.origin}${location.pathname}` },
      );
      if (error) throw error;
      authPage(
        "recover",
        "If this address can receive recovery messages, a reset link will arrive shortly.",
      );
    } else if (mode === "reset-password") {
      if (values.password !== values.confirmPassword)
        throw new Error("Passwords must match.");
      const { error } = await state.auth.updateUser({
        password: values.password,
      });
      if (error) throw error;
      await establishIdentity();
    } else {
      const { error } = await state.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });
      if (error)
        throw new Error(
          "Sign-in failed. Check your credentials and try again.",
        );
      await establishIdentity();
    }
  } catch (error) {
    formError(form, error);
  } finally {
    submit.disabled = false;
  }
}
async function establishIdentity() {
  const run = ++state.identityRun;
  state.viewer = null;
  app.innerHTML =
    '<main id="main" class="boot"><p role="status">Verifying your staff access…</p></main>';
  try {
    const viewer = await state.api.request("/v1/admin/me");
    if (
      !viewer?.id ||
      !Array.isArray(viewer.roles) ||
      !viewer.roles.some((r) => Object.hasOwn(ROLES, r))
    )
      throw new ApiError(
        "This account has no staff role. Contact your workspace administrator.",
        "FORBIDDEN",
        403,
      );
    if (viewer.requireMfa) {
      const { data: assurance, error: assuranceError } =
        await state.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (assurance.currentLevel !== "aal2") {
        await mfaDialog(true);
        return;
      }
    }
    if (run !== state.identityRun) return;
    if (state.lastViewerId && state.lastViewerId !== viewer.id)
      state.drafts.clear();
    state.previousPages.clear();
    state.lastViewerId = viewer.id;
    state.viewer = viewer;
    try {
      const saved = JSON.parse(
        localStorage.getItem("sfbf-admin-preferences") || "{}",
      );
      if (["comfortable", "compact"].includes(saved.density))
        state.preferences.density = saved.density;
    } catch {
      /* Storage restrictions do not prevent staff access. */
    }
    if (["#/sign-in", "#/recover", ""].includes(location.hash))
      history.replaceState(null, "", "#/overview");
    await loadRoute();
  } catch (error) {
    if (run !== state.identityRun) return;
    if (error.status === 401) {
      authPage("sign-in", "Sign in again to continue.");
      return;
    }
    app.innerHTML = `<main id="main" class="boot"><div class="access-state"><div class="brand-mark">${icon("shield")}</div><h1>${error.status === 403 ? "Staff access required" : "Staff workspace unavailable"}</h1><p>${esc(errorMessage(error))}</p><p class="small muted">The workspace opens only after the Core API verifies your staff permissions.</p><div class="row">${button("Retry access check", "retry-identity", true)}${button("Sign out", "sign-out")}</div></div></main>`;
  }
}
function clearStoredSession() {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      storage.removeItem("sfbf-admin-auth");
    } catch {}
  }
}
async function endSession(scope = "local") {
  if (state.overviewTimer) {
    clearTimeout(state.overviewTimer);
    state.overviewTimer = null;
  }
  ++state.identityRun;
  state.controller?.abort();
  state.viewer = null;
  state.data = null;
  state.drafts.clear();
  pendingRequests.clear();
  state.notice = "";
  if (dialog.open) dialog.close();
  try {
    const { error } = await state.auth?.signOut({ scope });
    if (error && scope === "global")
      toast(
        "Signed out on this device. Other devices may need to sign out separately.",
        true,
      );
  } catch {
    if (scope === "global")
      toast(
        "Signed out on this device. Other devices may need to sign out separately.",
        true,
      );
  } finally {
    clearStoredSession();
    authPage();
  }
}
async function mfaDialog(required = false) {
  const { data, error } = await state.auth.mfa.listFactors();
  if (error) throw error;
  const factor = data.totp?.find((f) => f.status === "verified");
  if (factor) {
    if (required)
      showDialog(
        "Verify your identity",
        `<form data-form="mfa-verify"><p class="small muted note-hint">Enter the current six-digit code from your authenticator app.</p>${field("code", "Authenticator code", "", "text", 'required inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" maxlength="6"')}${formFoot("Verify and continue")}</form>`,
        { factorId: factor.id, required: true },
      );
    else
      showDialog(
        "Authenticator enabled",
        notice("Your account has a verified authenticator.", "success") +
          '<p class="small muted">For authenticator recovery or removal, contact your security administrator.</p>' +
          button("Close", "close-dialog"),
      );
  } else
    showDialog(
      "Protect your staff account",
      `<p class="small muted note-hint">Add an authenticator app to verify sensitive workspace access.</p>${button("Set up authenticator", "enroll-mfa", true)}${required ? button("Sign out", "sign-out") : ""}`,
      { required },
    );
}
async function enrollMfa() {
  const required = modalTask?.required;
  const { data: existing, error: listingError } =
    await state.auth.mfa.listFactors();
  if (listingError) throw listingError;
  // Clean up only incomplete enrollments created by this portal, never verified factors.
  for (const factor of existing.totp || [])
    if (
      factor.status === "unverified" &&
      factor.friendly_name === "SellFastBuyFast Operations"
    ) {
      const { error } = await state.auth.mfa.unenroll({ factorId: factor.id });
      if (error) throw error;
    }
  const { data, error } = await state.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "SellFastBuyFast Operations",
  });
  if (error) throw error;
  showDialog(
    "Set up your authenticator",
    `<form data-form="mfa-verify"><p class="small muted note-hint">Add a time-based account in your authenticator using this setup key, then enter the six-digit code.</p><code class="code">${esc(data.totp.secret)}</code>${field("code", "Authenticator code", "", "text", 'required inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" maxlength="6"')}${formFoot("Verify authenticator")}</form>`,
    { factorId: data.id, required },
  );
}
async function verifyMfa(form, values) {
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const { error } = await state.auth.mfa.challengeAndVerify({
      factorId: modalTask.factorId,
      code: values.code,
    });
    if (error)
      throw new Error(
        "The code could not be verified. Enter the current code and try again.",
      );
    dialog.close();
    await establishIdentity();
  } finally {
    submit.disabled = false;
  }
}
function configUrl(value) {
  try {
    const u = new URL(value);
    return !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      (u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)))
      ? u.href.replace(/\/$/, "")
      : "";
  } catch {
    return "";
  }
}
async function loadConfig() {
  let config = window.SFBF_ADMIN_CONFIG;
  if (!config) {
    const result = await fetch("./api/runtime-config", {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    }).catch(() => null);
    if (result?.ok) {
      const payload = await result.json().catch(() => null);
      if (payload?.success) config = payload.data;
    }
  }
  if (!config?.apiUrl) {
    await new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "./config.local.js";
      script.onload = resolve;
      script.onerror = resolve;
      document.head.append(script);
    });
    config = window.SFBF_ADMIN_CONFIG || config;
  }
  const apiUrl = configUrl(config?.apiUrl),
    supabaseUrl = configUrl(config?.supabaseUrl),
    key = config?.supabaseAnonKey;
  if (
    !apiUrl ||
    !supabaseUrl ||
    typeof key !== "string" ||
    !key ||
    /YOUR-|service_role|sb_secret_/.test(key)
  )
    throw new Error(
      "Public workspace configuration is missing or invalid. Configure the Core API URL and Supabase public credentials, then retry.",
    );
  if (key.startsWith("eyJ")) {
    try {
      const payload = JSON.parse(
        atob(key.split(".")[1].replaceAll("-", "+").replaceAll("_", "/")),
      );
      if (payload.role !== "anon") throw new Error();
    } catch {
      throw new Error(
        "Use a public Supabase anon key, never a privileged server credential.",
      );
    }
  }
  if (new URL(apiUrl).origin === new URL(supabaseUrl).origin)
    throw new Error("The Core API URL must point to the marketplace API.");
  return { apiUrl, supabaseUrl, supabaseAnonKey: key,
    apiProxyPath: config.apiProxyPath === "/api/core" ? "/api/core" : undefined };
}
let authSubscription;
async function boot() {
  app.innerHTML =
    '<main id="main" class="boot"><p role="status">Connecting to your operations workspace…</p></main>';
  try {
    state.config = await loadConfig();
    if (!window.supabase?.createClient)
      throw new Error(
        "The identity client could not load. Refresh the page to retry.",
      );
    state.auth = window.supabase.createClient(
      state.config.supabaseUrl,
      state.config.supabaseAnonKey,
      {
        auth: {
          storageKey: "sfbf-admin-auth",
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: "pkce",
        },
      },
    ).auth;
    state.api = new AdminApi(state.config, state.auth);
    authSubscription?.unsubscribe();
    let recovering = false;
    const { data } = state.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        recovering = true;
        setTimeout(() => authPage("reset-password"), 0);
      }
      if (event === "SIGNED_OUT") {
        state.controller?.abort();
        ++state.generation;
        ++state.identityRun;
        state.viewer = null;
        state.data = null;
        state.drafts.clear();
        pendingRequests.clear();
        state.notice = "";
        if (dialog.open) dialog.close();
        authPage();
      }
    });
    authSubscription = data.subscription;
    if(location.hash.startsWith('#/accept-invitation?')) {
      invitationToken=new URLSearchParams(location.hash.split('?')[1]).get('token');
      history.replaceState(null,'','#/accept-invitation');
      app.innerHTML=`<main id="main" class="boot"><div class="access-state"><div class="eyebrow">SellFastBuyFast Operations</div><h1>Accept your staff invitation</h1><p>Verify your invitation to open the staff workspace. You will also set up or verify your authenticator.</p><form data-form="accept-invitation">${errorSlot}<button class="btn primary" type="submit">Accept invitation</button></form></div></main>`;
      return;
    }
    const { data: session, error } = await state.auth.getSession();
    if (error) throw error;
    if (recovering) return;
    if (session.session) await establishIdentity();
    else authPage(location.hash === "#/recover" ? "recover" : "sign-in");
  } catch (error) {
    app.innerHTML = `<main id="main" class="boot"><div class="access-state"><div class="brand-mark">${icon("store")}</div><div class="eyebrow">SellFastBuyFast Operations</div><h1>Workspace connection required</h1><p>${esc(error.message)}</p>${button("Retry connection", "retry-boot", true)}<p class="small muted">Deployment configuration is managed by your workspace administrator.</p></div></main>`;
  }
}
boot();
