// Isolated rendering and interaction checks. No test data or test transport is imported by the product.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import * as contracts from "../contracts.mjs";
import * as ui from "../ui.mjs";
import * as api from "../api.mjs";
const source = await readFile(new URL("../app.js", import.meta.url), "utf8");
function workspace() {
  const elements = new Map();
  function element() {
    return {
      innerHTML: "",
      dataset: {},
      open: false,
      isConnected: true,
      focus() {},
      setAttribute() {},
      addEventListener() {},
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
      },
      insertAdjacentHTML(_position, html) {
        this.innerHTML += html;
      },
    };
  }
  for (const id of ["#app", "#dialog", "#main"]) elements.set(id, element());
  const document = {
    querySelector: (selector) => elements.get(selector) || null,
    addEventListener() {},
    body: { dataset: {}, append() {} },
    createElement: element,
  };
  const context = vm.createContext({
    ...contracts,
    ...ui,
    ...api,
    document,
    window: { addEventListener() {} },
    location: { hash: "#/overview" },
    history: { replaceState() {} },
    URL,
    URLSearchParams,
    AbortController,
    DOMException,
    crypto: globalThis.crypto,
    console,
    setTimeout: () => 0,
    clearTimeout() {},
    localStorage: {
      getItem() {
        return null;
      },
      removeItem() {},
    },
    sessionStorage: {
      removeItem() {},
    },
  });
  const code = source
    .replace(/^import[\s\S]*?from "[^"\n]+";\n/gm, "")
    .replace(
      /boot\(\);\s*$/,
      "globalThis.subject={lagosInput,fromLagosInput,state,overview,list,detail,renderSettings,authPage,commandDialog,contentDialog,accessDialog,mutate,endSession};",
    );
  vm.runInContext(code, context);
  context.subject.state.viewer = {
    id: "operator",
    name: "Operator",
    email: "operator@example.invalid",
    roles: Object.keys(contracts.ROLES),
    capabilities: ["content:create", "access:invite"],
  };
  context.subject.state.config = {
    apiUrl: "https://api.invalid",
    supabaseUrl: "https://auth.invalid",
  };
  return { subject: context.subject, elements };
}
for (const [section, s] of Object.entries(contracts.SECTIONS)) {
  test(`${section}: renders its workspace and applicable detail tabs`, () => {
    const { subject, elements } = workspace();
    subject.state.route = contracts.parseRoute(contracts.routeUrl(section));
    if (section === "overview") {
      assert.match(
        subject.overview({ metrics: [], queues: [], activity: [] }),
        /Needs your attention/,
      );
      return;
    }
    if (section === "settings") {
      subject.renderSettings();
      assert.match(elements.get("#main").innerHTML, /Session security/);
      return;
    }
    assert.match(subject.list({ items: [], total: 0 }), /No records yet/);
    const record = {
      id: "record",
      name: "<script>unsafe</script>",
      status: s.statuses?.[0],
      registrationState: "in_review",
      version: 1,
      allowedActions: [],
    };
    subject.state.route.q = "saved filter";
    const populated = subject.list({
      items: [record],
      total: 1,
      nextCursor: null,
    });
    assert.ok(populated.includes("q=saved+filter"));
    assert.ok(!populated.includes("<script>unsafe"));
    const data = {
      record,
      items: [],
      activity: [],
      notes: [],
      messages: [],
      documents: [],
      media: [],
      variants: [],
      tracking: [],
      entries: [],
    };
    subject.state.data = data;
    const tabs = ["details", "evidence", "activity"];
    if (
      [
        "support",
        "disputes",
        "returns",
        "orders",
        "customers",
        "merchants",
      ].includes(section)
    )
      tabs.push("notes");
    if (section === "support") tabs.push("conversation");
    if (section === "catalogue") tabs.splice(0, tabs.length, "details");
    if (section === "orders") tabs.push("fulfilment");
    if (["refunds", "payouts", "reconciliation"].includes(section))
      tabs.push("ledger");
    for (const tab of tabs) {
      subject.state.route = { section, id: "record", tab };
      const html = subject.detail(data);
      assert.match(html, /Connected records/);
      assert.ok(!html.includes("<script>unsafe"));
      assert.match(html, new RegExp('aria-current="page"'));
    }
    subject.state.route.tab = "invalid";
    assert.match(subject.detail(data), /Tab not found/);
  });
}
test("Every command opens a reasoned confirmation with the correct record", () => {
  for (const [key, a] of Object.entries(contracts.ACTIONS)) {
    const { subject, elements } = workspace();
    const record = {
      id: "record",
      version: 1,
      status: a.from[0],
      registrationState: a.from[0],
      allowedActions: [key],
      requestedBy: "another",
    };
    subject.state.route = { section: a.section, id: "record" };
    subject.state.data = { record };
    subject.commandDialog(key);
    assert.equal(elements.get("#dialog").open, true, key);
    assert.match(
      elements.get("#dialog").innerHTML,
      /name="confirmed" required/,
    );
    assert.doesNotMatch(elements.get("#dialog").innerHTML, /name="confirmed"[^>]*checked/);
    assert.ok(elements.get("#dialog").innerHTML.includes(ui.esc(a.label)));
  }
});
test("Content, access and authentication forms are complete and do not invent records", () => {
  const { subject, elements } = workspace();
  subject.contentDialog();
  assert.match(elements.get("#dialog").innerHTML, /name="endsAt"/);
  subject.accessDialog();
  assert.match(elements.get("#dialog").innerHTML, /Send invitation/);
  for (const mode of ["sign-in", "recover", "reset-password"]) {
    subject.authPage(mode);
    assert.ok(elements.get("#app").innerHTML.includes(`data-form="${mode}"`));
  }
});
test("Emergency sign-out always returns to sign-in even if the network logout fails", async () => {
  const { subject, elements } = workspace();
  subject.state.auth = { signOut: async () => { throw new Error("offline"); } };
  subject.state.data = { items: ["private"] };
  await subject.endSession();
  assert.equal(subject.state.viewer, null);
  assert.equal(subject.state.data, null);
  assert.match(elements.get("#app").innerHTML, /data-form="sign-in"/);
});
test("Unknown submission outcome preserves request key and locks values for retry", async () => {
  const { subject } = workspace();
  let calls = [];
  subject.state.api = {
    request: async (path, options) => {
      calls.push({ path, ...options });
      throw new api.ApiError("Disconnected", "NETWORK_ERROR");
    },
  };
  const submit = { textContent: "Confirm", disabled: false },
    input = { disabled: false },
    error = { textContent: "", focus() {} };
  const form = {
    querySelector: (q) => (q === '[type="submit"]' ? submit : error),
    querySelectorAll: () => [input],
  };
  const descriptor = {
    path: "/v1/admin/content",
    body: { title: "Unit test" },
    version: 1,
  };
  await subject.mutate(form, descriptor, "Confirmed");
  assert.equal(input.disabled, true);
  assert.equal(submit.textContent, "Retry same request");
  assert.match(error.textContent, /not yet confirmed/);
  await subject.mutate(form, descriptor, "Confirmed");
  assert.equal(calls[0].key, calls[1].key);
  assert.equal(subject.state.notice, "");
});
test("Conflict blocks resubmission until the operator refreshes", async () => {
  const { subject } = workspace();
  subject.state.api = {
    request: async () => {
      throw new api.ApiError("Stale", "CONFLICT", 409);
    },
  };
  const submit = { textContent: "Confirm" },
    input = {},
    error = { focus() {} };
  const form = {
    querySelector: (q) => (q === '[type="submit"]' ? submit : error),
    querySelectorAll: () => [input],
  };
  await subject.mutate(
    form,
    { path: "/v1/admin/content", body: {}, version: 1 },
    "Confirmed",
  );
  assert.equal(submit.disabled, true);
  assert.equal(submit.textContent, "Refresh required");
  assert.equal(subject.state.notice, "");
});

test("Overview shows only permitted queues and orders with local dates and safe links", () => {
  const {subject} = workspace();
  const {state} = subject;
  state.route = contracts.parseRoute("#/overview");
  const data = {
    metrics: [{section:"catalogue", label:"Published products", status:"published", value:2}],
    queues: [{section:"support", label:"Open conversations", status:"open",count:1}],
    activity: [],
    orderDays: [{day:"2026-12-18",count:1}],
    recentOrders: [{id:"order",reference:"ORD-1",merchantName:"<script>",totalMinor:"1700000",
      status:"processing",updatedAt:"2026-12-17T23:15:00Z"}],
  };
  const html = subject.overview(data);
  assert.match(html, /#\/catalogue\?status=published/);
  assert.match(html, /#\/support\?status=open/);
  assert.match(html, /#\/orders\/order/);
  assert.match(html, /18 Dec 2026, 00:15 WAT/);
  assert.match(html, /Last 30 days/);
  assert.match(html, /₦17,000/);
  assert.doesNotMatch(html, /<script>/);
  state.viewer.roles = ["security_admin"];
  assert.doesNotMatch(subject.overview(data), /ORD-1|Open conversations|Published products|Order volume/);
});

test("Order detail distinguishes the buyer, recipient and the delivery carrier", () => {
  const {subject} = workspace();
  subject.state.route = contracts.parseRoute("#/orders/order");
  const record = {
    id:"order", reference:"ORD-1", status:"processing", shipmentStatus:"packed",
    merchantId:"merchant", customerId:"customer", customerName:"Buyer",
    shippingAddress:{contactName:"Recipient A"}, carrier:"platform_default",
    allowedActions:["assign"], assignedTo:"operator", escalatedAt:"2026-12-18T10:15:00Z",
  };
  const data = {record,items:[{name:"Dress",quantity:1,productId:"product"}]};
  subject.state.data = data;
  const html = subject.detail(data);
  for (const label of ["Packed", "Recipient A","Not assigned","Buyer","Escalated on",
      "#/merchants/merchant","#/customers/customer","#/support?q=order"]) {
    assert.ok(html.includes(label),label);
  }
  assert.doesNotMatch(html, /platform_default/);
  const row = ui.listRow("orders",record,"truck");
  assert.match(row, /data-label="Recipient"><span>Recipient A/);
  assert.match(row, /Escalated/);
  subject.state.route.tab = "fulfilment";
  assert.match(subject.detail(data), /#\/catalogue\/product/);
  subject.state.viewer.roles = ["support_agent"];
  assert.doesNotMatch(subject.detail(data), /#\/catalogue\/product|#\/merchants\/merchant/);
});

test("Campaign scheduling round trips in West Africa Time", () => {
  const {subject} = workspace();
  const instant = "2026-12-31T23:45:00.000Z";
  assert.equal(subject.lagosInput(instant),"2027-01-01T00:45");
  assert.equal(subject.fromLagosInput("2027-01-01T00:45"),instant);
  assert.equal(subject.lagosInput(null),"");

});

test("Customer directory keeps the search on status changes and opens the shopper's orders", () => {
  const { subject } = workspace();
  subject.state.route = contracts.parseRoute("#/customers?q=ada&sort=created_desc&status=active&cursor=page");
  const html = subject.list({
    statusCounts: [{status:"active",count:2}, {status:"restricted",count:1}],
    items: [{id:"shopper", name:"Ada Example", email:"<unsafe>@example.test",
      phone:"08000000123", status:"active", orderCount:2, totalMinor:"1700000", alsoMerchant:true}],
  });
  assert.match(html, /All customers <span>3/);
  assert.match(html, /Active <span>2/);
  assert.match(html, /q=ada&amp;sort=created_desc&amp;status=restricted"/);
  assert.match(html, /#\/orders\?q=shopper/);
  assert.match(html, /aria-label="View 2 orders for Ada Example"/);
  assert.match(html, /Also on a merchant team/);
  assert.match(html, /₦17,000.00/);
  assert.doesNotMatch(html, /<unsafe>/);
  assert.match(html, /08000000123/);
  assert.match(subject.list({items:[]}), /All statuses/);
});

test("Customer profiles link to real orders and only show stores to merchant reviewers", () => {
  const { subject } = workspace();
  subject.state.route = contracts.parseRoute("#/customers/buyer");
  const data = {
    record: { id:"buyer", name:"Test buyer", status:"active", allowedActions:[] },
    recentOrders: [{id:"order",reference:"ORD-52",merchantName:"Test Store",status:"processing",totalMinor:"1700000"}],
    stores: [{id:"store",name:"<script>"}],
  };
  subject.state.data = data;
  const html = subject.detail(data);
  assert.match(html, /#\/orders\/order/);
  assert.match(html, /#\/orders\?q=buyer/);
  assert.match(html, /#\/merchants\/store/);
  assert.doesNotMatch(html, /<script>/);
  subject.state.viewer.roles = ["support_agent"];
  const support = subject.detail(data);
  assert.match(support, /ORD-52/);
  assert.doesNotMatch(support, /Merchant account|#\/merchants\/store/);
});
