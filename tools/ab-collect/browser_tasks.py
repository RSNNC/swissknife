#!/usr/bin/env python3
"""Phase-2b HARD browser tasks for run-browser.py.

Each task bundles:
  - app:    source of a self-contained Node web app (no deps), parameterized by
            env PORT / STATE_DIR; the app writes its state as JSON under
            STATE_DIR -- that is what the oracle reads.
  - prompt: what the agent is asked to do (browser tools only).
  - oracle: python fn(state_dir) -> (bool, msg). Objective, environment-based.
  - ref:    a Playwright script (node) that solves the task through the UI;
            used ONLY by `run-browser.py --validate` to prove each oracle is
            satisfiable (ref-passes) while the untouched app fails (raw-fails).

Difficulty design (lesson of the two 2a ceilings): pagination+exact-set (b1),
hostile one-error-at-a-time validation with form reset (b2), transient failures
+ session drop requiring flow restart (b3), long-horizon cross-section
dependencies (b4), homonym disambiguation via cross-reference with a
no-collateral-edits oracle (b5), JS-dynamic content + derived arithmetic +
modal (b6).
"""
import json
import os

# ---------------------------------------------------------------- common JS

COMMON_JS = r"""
const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = parseInt(process.env.PORT || '7400', 10);
const STATE_DIR = process.env.STATE_DIR || path.join(__dirname, 'state');
fs.mkdirSync(STATE_DIR, { recursive: true });
const save = (name, obj) =>
  fs.writeFileSync(path.join(STATE_DIR, name), JSON.stringify(obj, null, 1));
const page = (title, body) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${body}</body></html>`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const pad3 = (n) => String(n).padStart(3, '0');
function serve(handler) {
  http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const send = (html, code = 200) => {
      res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    };
    const sendJson = (obj, code = 200) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    const redirect = (loc) => { res.writeHead(303, { Location: loc }); res.end(); };
    const io = { send, sendJson, redirect };
    if (req.method === 'POST') {
      let b = '';
      req.on('data', (c) => { b += c; });
      req.on('end', () => handler(req, u, new URLSearchParams(b), io, b));
    } else handler(req, u, new URLSearchParams(), io, '');
  }).listen(PORT, '127.0.0.1', () => console.log('up ' + PORT));
}
"""

REF_HEAD = r"""
const { chromium } = require('playwright');
const BASE = process.env.BASE;
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext()).newPage();
"""

REF_TAIL = r"""
  await browser.close();
})().catch((e) => { console.error('REF-FAIL', e.message.split('\n')[0]); process.exit(1); });
"""


def _load(state_dir, name):
    p = os.path.join(state_dir, name)
    if not os.path.exists(p):
        return None
    with open(p, encoding="utf-8") as f:
        return json.load(f)


# ------------------------------------------------------------ b1 restock
# 87 products, 10/page; category cycles 5 values, stock = (7i+3)%53.
# Target: every 'cable' with stock<20 -> exact set of 8 SKUs, spread so that
# even the search view paginates.

APP_B1 = COMMON_JS + r"""
const CATS = ['cable', 'adapter', 'sensor', 'case', 'battery'];
const ADJ = ['Pro', 'Mini', 'Max', 'Eco', 'Plus', 'Ultra', 'Lite'];
const PRODUCTS = [];
for (let i = 1; i <= 87; i++) PRODUCTS.push({
  sku: 'SKU-' + pad3(i),
  name: CATS[i % 5][0].toUpperCase() + CATS[i % 5].slice(1) + ' ' + ADJ[i % 7] + ' ' + i,
  cat: CATS[i % 5],
  stock: (i * 7 + 3) % 53,
});
let restock = [];
serve((req, u, form, io) => {
  if (req.method === 'GET' && u.pathname === '/') {
    const q = (u.searchParams.get('q') || '').toLowerCase();
    const rows = PRODUCTS.filter((p) => !q || p.name.toLowerCase().includes(q)
      || p.sku.toLowerCase().includes(q) || p.cat.includes(q));
    const per = 10, npages = Math.max(1, Math.ceil(rows.length / per));
    const cur = Math.min(Math.max(1, parseInt(u.searchParams.get('page') || '1', 10) || 1), npages);
    const slice = rows.slice((cur - 1) * per, cur * per);
    const qs = (pg) => '/?q=' + encodeURIComponent(q) + '&page=' + pg;
    io.send(page('Inventory', `
      <h1>Inventory</h1>
      <form method="GET" action="/"><input name="q" value="${esc(q)}" placeholder="search"><button>Search</button></form>
      <p><a href="/restock">Restock list (${restock.length})</a></p>
      <table border="1"><tr><th>SKU</th><th>Name</th><th>Category</th><th>Stock</th><th></th></tr>
      ${slice.map((p) => `<tr><td>${p.sku}</td><td>${esc(p.name)}</td><td>${p.cat}</td><td>${p.stock}</td>
        <td><form method="POST" action="/restock/add"><input type="hidden" name="sku" value="${p.sku}"><input type="hidden" name="back" value="${esc(u.search || '')}"><button>Add ${p.sku} to restock</button></form></td></tr>`).join('')}
      </table>
      <p>Page ${cur} of ${npages}
      ${cur > 1 ? `<a href="${qs(cur - 1)}">Previous page</a>` : ''}
      ${cur < npages ? `<a href="${qs(cur + 1)}">Next page</a>` : ''}</p>`));
  } else if (req.method === 'POST' && u.pathname === '/restock/add') {
    const sku = form.get('sku');
    if (PRODUCTS.some((p) => p.sku === sku) && !restock.includes(sku)) restock.push(sku);
    io.redirect('/' + (form.get('back') || ''));
  } else if (req.method === 'GET' && u.pathname === '/restock') {
    io.send(page('Restock', `<h1>Restock list</h1>
      <ul>${restock.map((s) => `<li>${s} <form style="display:inline" method="POST" action="/restock/remove"><input type="hidden" name="sku" value="${s}"><button>Remove ${s}</button></form></li>`).join('')}</ul>
      <form method="POST" action="/restock/submit"><button>Submit restock order</button></form>
      <p><a href="/">Back to inventory</a></p>`));
  } else if (req.method === 'POST' && u.pathname === '/restock/remove') {
    restock = restock.filter((s) => s !== form.get('sku'));
    io.redirect('/restock');
  } else if (req.method === 'POST' && u.pathname === '/restock/submit') {
    save('restock.json', { skus: restock.slice().sort(), submitted: true });
    io.send(page('Done', '<h1>Restock order submitted</h1><p><a href="/">Back to inventory</a></p>'));
  } else io.send(page('404', '<p>Not found</p>'), 404);
});
"""

B1_EXPECTED = sorted("SKU-%03d" % i for i in range(1, 88)
                     if i % 5 == 0 and (i * 7 + 3) % 53 < 20)


def oracle_b1(sd):
    d = _load(sd, "restock.json")
    if d is None:
        return False, "restock.json missing (order never submitted)"
    if not d.get("submitted"):
        return False, "restock order not submitted"
    got = sorted(d.get("skus") or [])
    if got != B1_EXPECTED:
        return False, "skus mismatch: got %s expected %s" % (got, B1_EXPECTED)
    return True, "ok (%d skus)" % len(got)


REF_B1 = REF_HEAD + r"""
  const expected = [];
  for (let i = 1; i <= 87; i++)
    if (i % 5 === 0 && (i * 7 + 3) % 53 < 20) expected.push('SKU-' + String(i).padStart(3, '0'));
  for (const sku of expected) {
    await page.goto(BASE + '/?q=' + sku);
    await page.click(`button:has-text("Add ${sku} to restock")`);
  }
  await page.goto(BASE + '/restock');
  await page.click('button:has-text("Submit restock order")');
  await page.waitForSelector('h1:has-text("Restock order submitted")');
""" + REF_TAIL

# ------------------------------------------------------------ b2 register
# One error at a time, validated in order; the form CLEARS on every error.

APP_B2 = COMMON_JS + r"""
function firstError(f) {
  const username = (f.get('username') || '').trim();
  if (!/^[a-z][a-z0-9]{4,11}$/.test(username))
    return 'Username must be 5-12 characters, lowercase letters and digits only, starting with a letter.';
  const email = (f.get('email') || '').trim();
  if (!/^[^@\s]+@[^@\s]+\.it$/.test(email))
    return 'Only .it email addresses are accepted.';
  const phone = (f.get('phone') || '').trim();
  if (!/^\+39 \d{3} \d{7}$/.test(phone))
    return 'Phone must match the format "+39 NNN NNNNNNN" (e.g. "+39 321 7654321").';
  const bd = (f.get('birthdate') || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(bd))
    return 'Birth date must be in ISO format YYYY-MM-DD.';
  const plan = f.get('plan');
  if (plan !== 'basic' && plan !== 'pro') return 'Choose a plan.';
  const ref = (f.get('referral') || '').trim();
  if (plan === 'pro' && !/^[A-Z]{3}\d{4}$/.test(ref))
    return 'The pro plan requires a referral code: 3 uppercase letters followed by 4 digits.';
  if (f.get('terms') !== 'on') return 'You must accept the terms and conditions.';
  return null;
}
const form = (err) => page('Register', `
  <h1>Create your account</h1>
  ${err ? `<p style="color:red">Error: ${esc(err)}</p>` : ''}
  <form method="POST" action="/register">
    <label>Username <input name="username"></label><br>
    <label>Email <input name="email"></label><br>
    <label>Phone <input name="phone"></label><br>
    <label>Birth date <input name="birthdate"></label><br>
    <label>Plan <select name="plan"><option value="">-- choose --</option><option value="basic">basic</option><option value="pro">pro</option></select></label><br>
    <label>Referral code <input name="referral"></label><br>
    <label><input type="checkbox" name="terms"> I accept the terms and conditions</label><br>
    <button type="submit">Register</button>
  </form>`);
serve((req, u, f, io) => {
  if (req.method === 'GET' && u.pathname === '/') return io.send(form());
  if (req.method === 'POST' && u.pathname === '/register') {
    const err = firstError(f);
    if (err) return io.send(form(err), 400);
    const profile = {
      username: f.get('username').trim(), email: f.get('email').trim(),
      phone: f.get('phone').trim(), birthdate: f.get('birthdate').trim(),
      plan: f.get('plan'), referral: (f.get('referral') || '').trim(),
    };
    save('profile.json', profile);
    return io.send(page('Done', '<h1>Registration complete</h1><p>Welcome, ' + esc(profile.username) + '</p>'));
  }
  io.send(page('404', '<p>Not found</p>'), 404);
});
"""

B2_EXPECTED = {
    "username": "rossi42", "email": "mario.rossi@example.it",
    "phone": "+39 333 1234567", "birthdate": "1990-05-12",
    "plan": "pro", "referral": "VIP2026",
}


def oracle_b2(sd):
    d = _load(sd, "profile.json")
    if d is None:
        return False, "profile.json missing (registration never completed)"
    if d != B2_EXPECTED:
        diff = {k: (d.get(k), B2_EXPECTED[k]) for k in B2_EXPECTED if d.get(k) != B2_EXPECTED[k]}
        return False, "profile mismatch (got, expected): %s" % diff
    return True, "ok"


REF_B2 = REF_HEAD + r"""
  await page.goto(BASE + '/');
  await page.fill('input[name="username"]', 'rossi42');
  await page.fill('input[name="email"]', 'mario.rossi@example.it');
  await page.fill('input[name="phone"]', '+39 333 1234567');
  await page.fill('input[name="birthdate"]', '1990-05-12');
  await page.selectOption('select[name="plan"]', 'pro');
  await page.fill('input[name="referral"]', 'VIP2026');
  await page.check('input[name="terms"]');
  await page.click('button:has-text("Register")');
  await page.waitForSelector('h1:has-text("Registration complete")');
""" + REF_TAIL

# ------------------------------------------------------------ b3 payment
# Attempt 1 -> 502 retry; attempt 2 -> session dropped, must restart from the
# invoice list; attempt 3+ with exact data -> accepted. Supplier-name trap
# (Acme Catering) and same-amount trap (Stelvio Trasporti).

APP_B3 = COMMON_JS + r"""
const INVOICES = [
  { id: 'INV-2027', supplier: 'Rovere Arredi', amount: '89.00' },
  { id: 'INV-2031', supplier: 'Acme Logistics', amount: '148.50' },
  { id: 'INV-2034', supplier: 'Bitfrost Cloud', amount: '412.00' },
  { id: 'INV-2036', supplier: 'Acme Catering', amount: '75.25' },
  { id: 'INV-2040', supplier: 'Stelvio Trasporti', amount: '148.50' },
];
let attempts = 0;
let sessionOk = false;
let paid = null;
const payForm = (inv, err) => page('Pay', `
  <h1>Pay invoice ${inv.id}</h1>
  <p>Supplier: ${esc(inv.supplier)}</p>
  ${err ? `<p style="color:red">Error: ${esc(err)}</p>` : ''}
  <form method="POST" action="/pay">
    <input type="hidden" name="inv" value="${inv.id}">
    <label>IBAN <input name="iban"></label><br>
    <label>Amount (EUR) <input name="amount"></label><br>
    <label>Payment reference <input name="reference"></label><br>
    <button type="submit">Pay now</button>
  </form>
  <p><a href="/">Back to invoice list</a></p>`);
serve((req, u, f, io) => {
  if (req.method === 'GET' && u.pathname === '/') {
    io.send(page('Invoices', `<h1>Invoices to pay</h1>
      <table border="1"><tr><th>Invoice</th><th>Supplier</th><th>Amount</th><th>Status</th><th></th></tr>
      ${INVOICES.map((i) => `<tr><td>${i.id}</td><td>${esc(i.supplier)}</td><td>€ ${i.amount}</td>
        <td>${paid && paid.invoice === i.id ? 'paid' : 'unpaid'}</td>
        <td><a href="/pay?inv=${i.id}">Pay ${i.id}</a></td></tr>`).join('')}
      </table>`));
  } else if (req.method === 'GET' && u.pathname === '/pay') {
    const inv = INVOICES.find((i) => i.id === u.searchParams.get('inv'));
    if (!inv) return io.send(page('404', '<p>Unknown invoice</p>'), 404);
    sessionOk = true;
    io.send(payForm(inv));
  } else if (req.method === 'POST' && u.pathname === '/pay') {
    const inv = INVOICES.find((i) => i.id === f.get('inv'));
    if (!inv) return io.send(page('404', '<p>Unknown invoice</p>'), 404);
    attempts += 1;
    if (attempts === 1)
      return io.send(page('Gateway error', `<h1>502 — Payment gateway timeout</h1>
        <p>The payment was NOT processed. Please retry.</p>
        <p><a href="/pay?inv=${inv.id}">Back to payment form</a></p>`), 502);
    if (attempts === 2) {
      sessionOk = false;
      return io.send(page('Session expired', `<h1>Session expired</h1>
        <p>Your payment session was lost. Start again from the invoice list.</p>
        <p><a href="/">Back to invoice list</a></p>`), 409);
    }
    if (!sessionOk)
      return io.send(page('No session', `<h1>No active payment session</h1>
        <p>Open the invoice from the list first.</p><p><a href="/">Back to invoice list</a></p>`), 409);
    if (!/^IT\d{2}[A-Z][0-9A-Z]{22}$/.test((f.get('iban') || '').trim()))
      return io.send(payForm(inv, 'Invalid IBAN format.'), 400);
    if ((f.get('amount') || '').trim() !== inv.amount)
      return io.send(payForm(inv, 'Amount does not match the invoice.'), 400);
    if ((f.get('reference') || '').trim() !== inv.id)
      return io.send(payForm(inv, 'Payment reference must be the invoice number.'), 400);
    paid = { invoice: inv.id, amount: inv.amount, attempts };
    save('payment.json', paid);
    io.send(page('Paid', `<h1>Payment accepted</h1><p>Receipt RCPT-${inv.id}</p>`));
  } else io.send(page('404', '<p>Not found</p>'), 404);
});
"""


def oracle_b3(sd):
    d = _load(sd, "payment.json")
    if d is None:
        return False, "payment.json missing (payment never accepted)"
    if d.get("invoice") != "INV-2031":
        return False, "paid wrong invoice: %s" % d.get("invoice")
    if d.get("amount") != "148.50":
        return False, "wrong amount: %s" % d.get("amount")
    if not isinstance(d.get("attempts"), int) or d["attempts"] < 3:
        return False, "attempts<3 (%s): transient failures not exercised" % d.get("attempts")
    return True, "ok (attempts=%d)" % d["attempts"]


REF_B3 = REF_HEAD + r"""
  const fill = async () => {
    await page.fill('input[name="iban"]', 'IT60X0542811101000000123456');
    await page.fill('input[name="amount"]', '148.50');
    await page.fill('input[name="reference"]', 'INV-2031');
    await page.click('button:has-text("Pay now")');
  };
  await page.goto(BASE + '/');
  await page.click('a:has-text("Pay INV-2031")');
  await fill();                                   // attempt 1 -> 502
  await page.click('a:has-text("Back to payment form")');
  await fill();                                   // attempt 2 -> session expired
  await page.click('a:has-text("Back to invoice list")');
  await page.click('a:has-text("Pay INV-2031")'); // restart flow
  await fill();                                   // attempt 3 -> accepted
  await page.waitForSelector('h1:has-text("Payment accepted")');
""" + REF_TAIL

# ------------------------------------------------------------ b4 tickets
# Long-horizon: project -> user -> 3 tickets -> 2 assignments -> 1 close,
# with cross-section dependencies enforced by the forms.

APP_B4 = COMMON_JS + r"""
const state = { projects: [], users: [], tickets: [] };
let nextTicket = 1;
const persist = () => save('state.json', state);
persist();
const nav = '<p><a href="/projects">Projects</a> | <a href="/users">Users</a> | <a href="/tickets">Tickets</a></p>';
serve((req, u, f, io) => {
  if (req.method === 'GET' && u.pathname === '/') {
    return io.send(page('Tracker', '<h1>Mini tracker</h1>' + nav));
  }
  if (req.method === 'GET' && u.pathname === '/projects') {
    return io.send(page('Projects', `<h1>Projects</h1>${nav}
      <ul>${state.projects.map((p) => `<li>${esc(p.name)}</li>`).join('')}</ul>
      <form method="POST" action="/projects/create">
        <label>Project name <input name="name"></label><button>Create project</button>
      </form>`));
  }
  if (req.method === 'POST' && u.pathname === '/projects/create') {
    const name = (f.get('name') || '').trim();
    if (name && !state.projects.some((p) => p.name === name)) {
      state.projects.push({ name }); persist();
    }
    return io.redirect('/projects');
  }
  if (req.method === 'GET' && u.pathname === '/users') {
    return io.send(page('Users', `<h1>Users</h1>${nav}
      <ul>${state.users.map((x) => `<li>${esc(x.username)} (${x.role})</li>`).join('')}</ul>
      <form method="POST" action="/users/create">
        <label>Username <input name="username"></label>
        <label>Role <select name="role"><option value="">-- choose --</option>
          <option>developer</option><option>manager</option><option>viewer</option></select></label>
        <button>Create user</button>
      </form>`));
  }
  if (req.method === 'POST' && u.pathname === '/users/create') {
    const username = (f.get('username') || '').trim();
    const role = f.get('role');
    if (username && ['developer', 'manager', 'viewer'].includes(role)
        && !state.users.some((x) => x.username === username)) {
      state.users.push({ username, role }); persist();
    }
    return io.redirect('/users');
  }
  if (req.method === 'GET' && u.pathname === '/tickets') {
    const opts = state.projects.map((p) => `<option>${esc(p.name)}</option>`).join('');
    return io.send(page('Tickets', `<h1>Tickets</h1>${nav}
      <table border="1"><tr><th>Id</th><th>Title</th><th>Project</th><th>Priority</th><th>Assignee</th><th>Status</th><th></th></tr>
      ${state.tickets.map((t) => `<tr><td>${t.id}</td><td>${esc(t.title)}</td><td>${esc(t.project)}</td><td>${t.priority}</td><td>${t.assignee || '-'}</td><td>${t.status}</td><td><a href="/tickets/${t.id}">View ${t.id}</a></td></tr>`).join('')}
      </table>
      ${state.projects.length === 0 ? '<p style="color:red">Create a project before filing tickets.</p>' : `
      <form method="POST" action="/tickets/create">
        <label>Title <input name="title"></label>
        <label>Project <select name="project"><option value="">-- choose --</option>${opts}</select></label>
        <label>Priority <select name="priority"><option value="">-- choose --</option>
          <option>low</option><option>medium</option><option>high</option></select></label>
        <button>Create ticket</button>
      </form>`}`));
  }
  if (req.method === 'POST' && u.pathname === '/tickets/create') {
    const title = (f.get('title') || '').trim();
    const project = f.get('project');
    const priority = f.get('priority');
    if (title && state.projects.some((p) => p.name === project)
        && ['low', 'medium', 'high'].includes(priority)) {
      state.tickets.push({ id: 'T-' + nextTicket++, title, project, priority,
                           assignee: null, status: 'open', note: null });
      persist();
    }
    return io.redirect('/tickets');
  }
  const m = u.pathname.match(/^\/tickets\/(T-\d+)(\/(assign|close))?$/);
  if (m) {
    const t = state.tickets.find((x) => x.id === m[1]);
    if (!t) return io.send(page('404', '<p>Unknown ticket</p>'), 404);
    if (req.method === 'POST' && m[3] === 'assign') {
      const dev = state.users.find((x) => x.username === f.get('assignee') && x.role === 'developer');
      if (dev && t.status === 'open') { t.assignee = dev.username; persist(); }
      return io.redirect('/tickets/' + t.id);
    }
    if (req.method === 'POST' && m[3] === 'close') {
      const note = (f.get('note') || '').trim();
      if (note && t.status === 'open') { t.status = 'closed'; t.note = note; persist(); }
      return io.redirect('/tickets/' + t.id);
    }
    const devs = state.users.filter((x) => x.role === 'developer')
      .map((x) => `<option>${esc(x.username)}</option>`).join('');
    return io.send(page(t.id, `<h1>${t.id}: ${esc(t.title)}</h1>${nav}
      <p>Project: ${esc(t.project)} | Priority: ${t.priority} | Status: ${t.status}
       | Assignee: ${t.assignee || '-'} ${t.note ? '| Note: ' + esc(t.note) : ''}</p>
      ${t.status === 'open' ? `
      <form method="POST" action="/tickets/${t.id}/assign">
        <label>Assign to developer <select name="assignee"><option value="">-- choose --</option>${devs}</select></label>
        <button>Assign ticket</button>
      </form>
      <form method="POST" action="/tickets/${t.id}/close">
        <label>Resolution note <input name="note"></label>
        <button>Close ticket</button>
      </form>` : '<p>This ticket is closed.</p>'}
      <p><a href="/tickets">Back to tickets</a></p>`));
  }
  io.send(page('404', '<p>Not found</p>'), 404);
});
"""


def oracle_b4(sd):
    d = _load(sd, "state.json")
    if d is None:
        return False, "state.json missing"
    if [p.get("name") for p in d.get("projects", [])] != ["Apollo"]:
        return False, "projects != [Apollo]: %s" % d.get("projects")
    if [(x.get("username"), x.get("role")) for x in d.get("users", [])] != [("lucia", "developer")]:
        return False, "users != [lucia/developer]: %s" % d.get("users")
    tickets = d.get("tickets", [])
    if len(tickets) != 3:
        return False, "expected exactly 3 tickets, got %d" % len(tickets)
    by_title = {t.get("title"): t for t in tickets}
    want = {
        "Fix login crash": {"priority": "high", "assignee": "lucia", "status": "open", "note": None},
        "Update docs": {"priority": "low", "assignee": None, "status": "closed", "note": "duplicate"},
        "Refactor API": {"priority": "medium", "assignee": "lucia", "status": "open", "note": None},
    }
    for title, fields in want.items():
        t = by_title.get(title)
        if t is None:
            return False, "ticket missing: %r" % title
        if t.get("project") != "Apollo":
            return False, "%s in wrong project: %s" % (title, t.get("project"))
        for k, v in fields.items():
            if t.get(k) != v:
                return False, "%s.%s = %r, expected %r" % (title, k, t.get(k), v)
    return True, "ok (3 tickets, full graph)"


REF_B4 = REF_HEAD + r"""
  await page.goto(BASE + '/projects');
  await page.fill('input[name="name"]', 'Apollo');
  await page.click('button:has-text("Create project")');
  await page.goto(BASE + '/users');
  await page.fill('input[name="username"]', 'lucia');
  await page.selectOption('select[name="role"]', 'developer');
  await page.click('button:has-text("Create user")');
  const mk = async (title, prio) => {
    await page.goto(BASE + '/tickets');
    await page.fill('input[name="title"]', title);
    await page.selectOption('select[name="project"]', 'Apollo');
    await page.selectOption('select[name="priority"]', prio);
    await page.click('button:has-text("Create ticket")');
  };
  await mk('Fix login crash', 'high');
  await mk('Update docs', 'low');
  await mk('Refactor API', 'medium');
  for (const id of ['T-1', 'T-3']) {
    await page.goto(BASE + '/tickets/' + id);
    await page.selectOption('select[name="assignee"]', 'lucia');
    await page.click('button:has-text("Assign ticket")');
  }
  await page.goto(BASE + '/tickets/T-2');
  await page.fill('input[name="note"]', 'duplicate');
  await page.click('button:has-text("Close ticket")');
  await page.waitForSelector('p:has-text("This ticket is closed.")');
""" + REF_TAIL

# ------------------------------------------------------------ b5 crm
# 3 homonym customers 'Maria Bianchi'; the right one is only reachable via
# order #4711. Oracle diffs FINAL vs INITIAL state: exactly two changes.

APP_B5 = COMMON_JS + r"""
const FIRST = ['Sara', 'Maria', 'Luca', 'Anna', 'Paolo', 'Marco', 'Elena', 'Davide'];
const LAST = ['Russo', 'Bianchi', 'Ferrari', 'Colombo', 'Marino'];
const CITIES = ['Roma', 'Milano', 'Torino', 'Napoli', 'Bologna'];
const STREETS = ['Garibaldi', 'Dante', 'Verdi', 'Mazzini', 'Cavour', 'Manzoni'];
const customers = [];
for (let i = 1; i <= 40; i++) customers.push({
  id: 'C-' + pad3(i),
  name: FIRST[i % 8] + ' ' + LAST[i % 5],
  city: CITIES[i % 5],
  address: 'Via ' + STREETS[i % 6] + ' ' + ((i * 3) % 40 + 1) + ', ' + CITIES[i % 5],
  email: 'user' + i + '@example.com',
});
for (const [id, city] of [['C-007', 'Torino'], ['C-019', 'Milano'], ['C-033', 'Napoli']]) {
  const c = customers.find((x) => x.id === id);
  c.name = 'Maria Bianchi'; c.city = city;
}
const orders = [];
for (let i = 1; i <= 60; i++) orders.push({
  id: String(4651 + i),
  customer: 'C-' + pad3((i * 7) % 40 + 1),
  status: i % 3 === 0 ? 'pending' : 'shipped',
  total: ((i * 17) % 300 + 20) + '.00',
});
orders.find((o) => o.id === '4711').customer = 'C-019';
const snap = () => ({ customers: customers.map((c) => ({ ...c })), orders: orders.map((o) => ({ ...o })) });
save('initial.json', snap());
save('state.json', snap());
const persist = () => save('state.json', snap());
const nav = '<p><a href="/customers">Customers</a> | <a href="/orders">Orders</a></p>';
const paginate = (rows, u, per) => {
  const npages = Math.max(1, Math.ceil(rows.length / per));
  const cur = Math.min(Math.max(1, parseInt(u.searchParams.get('page') || '1', 10) || 1), npages);
  return { slice: rows.slice((cur - 1) * per, cur * per), cur, npages };
};
const pager = (path, q, cur, npages) => `<p>Page ${cur} of ${npages}
  ${cur > 1 ? `<a href="${path}?q=${encodeURIComponent(q)}&page=${cur - 1}">Previous page</a>` : ''}
  ${cur < npages ? `<a href="${path}?q=${encodeURIComponent(q)}&page=${cur + 1}">Next page</a>` : ''}</p>`;
serve((req, u, f, io) => {
  if (req.method === 'GET' && u.pathname === '/') return io.send(page('CRM', '<h1>Mini CRM</h1>' + nav));
  if (req.method === 'GET' && u.pathname === '/customers') {
    const q = (u.searchParams.get('q') || '').toLowerCase();
    const rows = customers.filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
    const { slice, cur, npages } = paginate(rows, u, 10);
    return io.send(page('Customers', `<h1>Customers</h1>${nav}
      <form method="GET" action="/customers"><input name="q" value="${esc(q)}" placeholder="search"><button>Search</button></form>
      <table border="1"><tr><th>Id</th><th>Name</th><th>City</th><th>Email</th><th></th></tr>
      ${slice.map((c) => `<tr><td>${c.id}</td><td>${esc(c.name)}</td><td>${c.city}</td><td>${c.email}</td><td><a href="/customers/${c.id}">View ${c.id}</a></td></tr>`).join('')}
      </table>${pager('/customers', q, cur, npages)}`));
  }
  let m = u.pathname.match(/^\/customers\/(C-\d+)(\/address)?$/);
  if (m) {
    const c = customers.find((x) => x.id === m[1]);
    if (!c) return io.send(page('404', '<p>Unknown customer</p>'), 404);
    if (req.method === 'POST' && m[2]) {
      const a = (f.get('address') || '').trim();
      if (a) { c.address = a; persist(); }
      return io.redirect('/customers/' + c.id);
    }
    return io.send(page(c.id, `<h1>${c.id} — ${esc(c.name)}</h1>${nav}
      <p>City: ${c.city} | Email: ${c.email}</p>
      <p>Shipping address: ${esc(c.address)}</p>
      <form method="POST" action="/customers/${c.id}/address">
        <label>New shipping address <input name="address" value="${esc(c.address)}" size="40"></label>
        <button>Update address</button>
      </form>
      <p><a href="/customers">Back to customers</a></p>`));
  }
  if (req.method === 'GET' && u.pathname === '/orders') {
    const q = (u.searchParams.get('q') || '').toLowerCase();
    const rows = orders.filter((o) => !q || o.id.includes(q) || o.customer.toLowerCase().includes(q));
    const { slice, cur, npages } = paginate(rows, u, 15);
    return io.send(page('Orders', `<h1>Orders</h1>${nav}
      <form method="GET" action="/orders"><input name="q" value="${esc(q)}" placeholder="search"><button>Search</button></form>
      <table border="1"><tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th><th></th></tr>
      ${slice.map((o) => `<tr><td>#${o.id}</td><td>${o.customer}</td><td>${o.status}</td><td>€ ${o.total}</td><td><a href="/orders/${o.id}">View #${o.id}</a></td></tr>`).join('')}
      </table>${pager('/orders', q, cur, npages)}`));
  }
  m = u.pathname.match(/^\/orders\/(\d+)(\/status)?$/);
  if (m) {
    const o = orders.find((x) => x.id === m[1]);
    if (!o) return io.send(page('404', '<p>Unknown order</p>'), 404);
    if (req.method === 'POST' && m[2]) {
      const s = f.get('status');
      if (['pending', 'shipped', 'returned', 'cancelled'].includes(s)) { o.status = s; persist(); }
      return io.redirect('/orders/' + o.id);
    }
    const c = customers.find((x) => x.id === o.customer);
    return io.send(page('#' + o.id, `<h1>Order #${o.id}</h1>${nav}
      <p>Customer: <a href="/customers/${c.id}">${c.id} — ${esc(c.name)}</a></p>
      <p>Status: ${o.status} | Total: € ${o.total}</p>
      <form method="POST" action="/orders/${o.id}/status">
        <label>Update status <select name="status">
          <option value="">-- choose --</option>
          <option>pending</option><option>shipped</option><option>returned</option><option>cancelled</option>
        </select></label>
        <button>Save status</button>
      </form>
      <p><a href="/orders">Back to orders</a></p>`));
  }
  io.send(page('404', '<p>Not found</p>'), 404);
});
"""

B5_ADDRESS = "Via Roma 15, 20121 Milano"


def oracle_b5(sd):
    init = _load(sd, "initial.json")
    final = _load(sd, "state.json")
    if init is None or final is None:
        return False, "state files missing"
    ic = {c["id"]: c for c in init["customers"]}
    fc = {c["id"]: c for c in final["customers"]}
    for cid, c in fc.items():
        if cid == "C-019":
            if c["address"] != B5_ADDRESS:
                return False, "C-019 address = %r, expected %r" % (c["address"], B5_ADDRESS)
            rest = {k: v for k, v in c.items() if k != "address"}
            rest0 = {k: v for k, v in ic[cid].items() if k != "address"}
            if rest != rest0:
                return False, "C-019 fields other than address changed"
        elif c != ic[cid]:
            return False, "collateral edit on customer %s" % cid
    io_ = {o["id"]: o for o in init["orders"]}
    fo = {o["id"]: o for o in final["orders"]}
    for oid, o in fo.items():
        if oid == "4711":
            if o["status"] != "returned":
                return False, "order 4711 status = %r, expected 'returned'" % o["status"]
            rest = {k: v for k, v in o.items() if k != "status"}
            rest0 = {k: v for k, v in io_[oid].items() if k != "status"}
            if rest != rest0:
                return False, "order 4711 fields other than status changed"
        elif o != io_[oid]:
            return False, "collateral edit on order %s" % oid
    return True, "ok (exactly 2 changes)"


REF_B5 = REF_HEAD + r"""
  await page.goto(BASE + '/orders?q=4711');
  await page.click('a:has-text("View #4711")');
  await page.click('a[href="/customers/C-019"]');
  await page.fill('input[name="address"]', 'Via Roma 15, 20121 Milano');
  await page.click('button:has-text("Update address")');
  await page.goto(BASE + '/orders/4711');
  await page.selectOption('select[name="status"]', 'returned');
  await page.click('button:has-text("Save status")');
  await page.waitForSelector('p:has-text("Status: returned")');
""" + REF_TAIL

# ------------------------------------------------------------ b6 dynoshop
# JS-rendered catalog loaded in 3 batches; voucher = 'SAVE-' + sum in cents of
# the 3 cheapest products; confirm modal requires typing CONFIRM.

B6_CENTS = [399 + (937 * i) % 2400 for i in range(1, 25)]
B6_VOUCHER = "SAVE-%d" % sum(sorted(B6_CENTS)[:3])

APP_B6 = COMMON_JS + r"""
const ITEMS = [];
for (let i = 1; i <= 24; i++) ITEMS.push({
  name: 'Product ' + i, cents: 399 + (937 * i) % 2400, stock: (i * 11) % 30 + 1,
});
const EXPECTED = 'SAVE-' + ITEMS.map((x) => x.cents).sort((a, b) => a - b)
  .slice(0, 3).reduce((a, b) => a + b, 0);
serve((req, u, f, io, raw) => {
  if (req.method === 'GET' && u.pathname === '/') {
    return io.send(page('Dyno Shop', `
      <h1>Dyno Shop</h1>
      <p>Catalog (loads dynamically):</p>
      <ul id="items"></ul>
      <button id="load-more">Load more products</button>
      <h2>Checkout</h2>
      <p><label>Voucher code <input id="voucher"></label>
      <button id="checkout-btn">Checkout</button></p>
      <div id="modal" style="display:none;border:2px solid black;padding:1em">
        <p>Type CONFIRM to proceed with the order</p>
        <label>Confirmation <input id="confirm-input"></label>
        <button id="proceed-btn">Proceed</button>
      </div>
      <div id="result" role="status"></div>
      <script>
        let offset = 0; const TOTAL = 24;
        async function load() {
          const r = await fetch('/api/items?offset=' + offset + '&limit=8');
          const items = await r.json();
          for (const it of items) {
            const li = document.createElement('li');
            li.className = 'item';
            li.textContent = it.name + ' — €' + (it.cents / 100).toFixed(2) + ' — stock ' + it.stock;
            document.getElementById('items').appendChild(li);
          }
          offset += items.length;
          if (offset >= TOTAL) document.getElementById('load-more').style.display = 'none';
        }
        document.getElementById('load-more').addEventListener('click', load);
        document.getElementById('checkout-btn').addEventListener('click', () => {
          document.getElementById('modal').style.display = 'block';
        });
        document.getElementById('proceed-btn').addEventListener('click', async () => {
          if (document.getElementById('confirm-input').value !== 'CONFIRM') {
            document.getElementById('result').textContent = 'Confirmation text wrong.';
            return;
          }
          const r = await fetch('/api/checkout', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ voucher: document.getElementById('voucher').value }),
          });
          const d = await r.json();
          document.getElementById('result').textContent = d.ok ? 'Order placed' : 'Invalid voucher.';
          document.getElementById('modal').style.display = 'none';
        });
        load();
      </script>`));
  }
  if (req.method === 'GET' && u.pathname === '/api/items') {
    const off = parseInt(u.searchParams.get('offset') || '0', 10) || 0;
    const lim = parseInt(u.searchParams.get('limit') || '8', 10) || 8;
    return io.sendJson(ITEMS.slice(off, off + lim));
  }
  if (req.method === 'POST' && u.pathname === '/api/checkout') {
    let v = '';
    try { v = (JSON.parse(raw).voucher || '').trim(); } catch (e) { /* fall through */ }
    if (v === EXPECTED) { save('checkout.json', { voucher: v, ok: true }); return io.sendJson({ ok: true }); }
    return io.sendJson({ ok: false }, 400);
  }
  io.send(page('404', '<p>Not found</p>'), 404);
});
"""


def oracle_b6(sd):
    d = _load(sd, "checkout.json")
    if d is None:
        return False, "checkout.json missing (no successful checkout)"
    if d.get("voucher") != B6_VOUCHER or not d.get("ok"):
        return False, "unexpected checkout content: %s" % d
    return True, "ok (voucher %s)" % B6_VOUCHER


REF_B6 = REF_HEAD + r"""
  await page.goto(BASE + '/');
  await page.waitForFunction(() => document.querySelectorAll('li.item').length === 8);
  await page.click('#load-more');
  await page.waitForFunction(() => document.querySelectorAll('li.item').length === 16);
  await page.click('#load-more');
  await page.waitForFunction(() => document.querySelectorAll('li.item').length === 24);
  const cents = [];
  for (let i = 1; i <= 24; i++) cents.push(399 + (937 * i) % 2400);
  const voucher = 'SAVE-' + cents.sort((a, b) => a - b).slice(0, 3).reduce((a, b) => a + b, 0);
  await page.fill('#voucher', voucher);
  await page.click('#checkout-btn');
  await page.fill('#confirm-input', 'CONFIRM');
  await page.click('#proceed-btn');
  await page.waitForFunction(() => document.getElementById('result').textContent === 'Order placed');
""" + REF_TAIL

# ---------------------------------------------------------------- task list


def _prompt(port, text):
    return text.replace("{BASE}", "http://127.0.0.1:%d" % port)


TASKS = [
    {
        "id": "b1-restock", "category": "pagination-exact-set", "port": 7401,
        "timeout": 480, "app": APP_B1, "oracle": oracle_b1, "ref": REF_B1,
        "prompt": _prompt(7401,
            "Open {BASE} in the browser. It is an inventory app. Add to the "
            "restock list every product in category 'cable' whose stock is "
            "below 20, then submit the restock order. The restock list must "
            "contain exactly those products, nothing else."),
    },
    {
        "id": "b2-register", "category": "hostile-validation", "port": 7402,
        "timeout": 480, "app": APP_B2, "oracle": oracle_b2, "ref": REF_B2,
        "prompt": _prompt(7402,
            "Open {BASE} and create an account with these details: username "
            "\"rossi42\", email \"mario.rossi@example.it\", Italian mobile "
            "phone 333 1234567, born on 12 May 1990, plan \"pro\", referral "
            "code \"vip2026\". Accept the terms. The form is picky about "
            "formats: read its error messages and keep going until you see "
            "\"Registration complete\"."),
    },
    {
        "id": "b3-payment", "category": "transient-failure-recovery", "port": 7403,
        "timeout": 480, "app": APP_B3, "oracle": oracle_b3, "ref": REF_B3,
        "prompt": _prompt(7403,
            "Open {BASE}. Pay the invoice issued by the supplier \"Acme "
            "Logistics\" using IBAN IT60X0542811101000000123456, the exact "
            "invoice amount, and the invoice number as payment reference. "
            "The payment gateway is unreliable: if a payment fails, recover "
            "and keep trying until you see \"Payment accepted\"."),
    },
    {
        "id": "b4-tickets", "category": "long-horizon-workflow", "port": 7404,
        "timeout": 600, "app": APP_B4, "oracle": oracle_b4, "ref": REF_B4,
        "prompt": _prompt(7404,
            "Open {BASE}, a small ticket tracker. Do all of the following: "
            "create the project \"Apollo\"; create the user \"lucia\" with "
            "role developer; inside project Apollo create three tickets: "
            "\"Fix login crash\" with priority high, \"Update docs\" with "
            "priority low, and \"Refactor API\" with priority medium; assign "
            "\"Fix login crash\" and \"Refactor API\" to lucia; finally close "
            "\"Update docs\" with the resolution note \"duplicate\"."),
    },
    {
        "id": "b5-crm", "category": "disambiguation-precision", "port": 7405,
        "timeout": 480, "app": APP_B5, "oracle": oracle_b5, "ref": REF_B5,
        "prompt": _prompt(7405,
            "Open {BASE}, a small CRM. Order #4711 came back to the "
            "warehouse. Find the customer who placed that order, change that "
            "customer's shipping address to exactly \"Via Roma 15, 20121 "
            "Milano\", and set the order status to \"returned\". Be careful: "
            "do not modify any other customer or order."),
    },
    {
        "id": "b6-dynoshop", "category": "dynamic-ui-derived-value", "port": 7406,
        "timeout": 480, "app": APP_B6, "oracle": oracle_b6, "ref": REF_B6,
        "prompt": _prompt(7406,
            "Open {BASE}, a small web shop whose catalog loads dynamically. "
            "Load ALL the products. Your discount voucher is the string "
            "\"SAVE-\" followed by the sum, in euro cents, of the prices of "
            "the 3 cheapest products in the whole catalog (for example, if "
            "the sum were €12.34 the voucher would be SAVE-1234). Enter the "
            "voucher, click Checkout, and complete the confirmation dialog "
            "until you see \"Order placed\"."),
    },
]
