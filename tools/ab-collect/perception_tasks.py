#!/usr/bin/env python3
"""One-shot perception tasks (direction B): seeded-defect review with an
OBJECTIVE oracle, in the regime where the verify-loop is structurally
unavailable (single turn, no tools, content inline).

Each task: {id, files: {name: source}, seeded: [bug...], prompt_intro}.
Each seeded bug: {key, file, anchor (unique substring locating the buggy
line), kind, desc, regex (fallback matcher on the model's description)}.

The model gets NUMBERED listings and must answer one finding per line as
`file:line — description`. The matcher scores a seeded bug as FOUND if a
reported finding cites the right file and a line within +/-3 of the anchor
line, OR if its description matches the bug's regex (fallback for findings
reported against a nearby related line). Primary metric: RECALL over all
seeded bugs. Secondary: unmatched findings (false-positive proxy).

Design rules: every seeded bug is a REAL behavioral defect (no syntax
errors, nothing a linter flags trivially); the surrounding code is correct
distractor material; bugs are located via unique anchor substrings so line
numbers are computed, never hardcoded.
"""

# --------------------------------------------------------------- t1 datetime

T1_FILE = '''\
"""Scheduling helpers for the report generator."""
import datetime


def parse_when(s):
    """Accept '2026-06-12' or full ISO timestamps."""
    s = s.strip()
    if len(s) == 10:
        return datetime.datetime.fromisoformat(s + "T00:00:00")
    return datetime.datetime.fromisoformat(s)


def next_month_same_day(d):
    """First run of a monthly report: same day, next month."""
    month = (d.month + 1) % 12
    year = d.year + (1 if d.month == 12 else 0)
    return d.replace(year=year, month=month)


def seconds_between(a, b):
    """Positive distance in seconds between two datetimes."""
    delta = b - a if b > a else a - b
    return delta.seconds


def is_overdue(deadline, now=None):
    if now is None:
        now = datetime.datetime.utcnow()
    return now > deadline


def collect_runs(schedule, out=[]):
    """Expand a schedule dict into a flat list of run datetimes."""
    for base, repeats in schedule.items():
        for i in range(repeats):
            out.append(base + datetime.timedelta(days=7 * i))
    return sorted(out)


def business_days(start, end):
    days = 0
    cur = start
    while cur < end:
        if cur.weekday() < 5:
            days += 1
        cur += datetime.timedelta(days=1)
    return days


def fmt(d):
    return d.strftime("%Y-%m-%d %H:%M")
'''

T1_SEEDED = [
    {"key": "t1-month-mod", "file": "schedule.py",
     "anchor": "month = (d.month + 1) % 12",
     "kind": "boundary",
     "desc": "December: (12+1)%12 = 1 is right but November gives 0 -> "
             "invalid month 0; modulo is wrong for 1-based months",
     "regex": r"(month|%\s*12|modulo).{0,80}(0|invalid|zero|dicembre|november|novembre)"},
    {"key": "t1-delta-seconds", "file": "schedule.py",
     "anchor": "return delta.seconds",
     "kind": "api-misuse",
     "desc": ".seconds is only the seconds component (0-86399), not the "
             "total: loses whole days; should be total_seconds()",
     "regex": r"total_seconds|\.seconds.{0,60}(component|86399|day|giorn|wrong|only)"},
    {"key": "t1-naive-aware", "file": "schedule.py",
     "anchor": "now = datetime.datetime.utcnow()",
     "kind": "tz-mix",
     "desc": "utcnow() is naive; comparing it with an aware deadline (ISO "
             "with offset parses as aware) raises TypeError",
     "regex": r"(naive|aware|timezone|tz).{0,80}(mix|compar|TypeError|offset)"},
    {"key": "t1-mutable-default", "file": "schedule.py",
     "anchor": "def collect_runs(schedule, out=[])",
     "kind": "mutable-default",
     "desc": "mutable default argument: out=[] accumulates across calls",
     "regex": r"(mutable|default).{0,40}(argument|arg|list|\[\])"},
]

# --------------------------------------------------------------- t2 js async

T2_FILE = '''\
// Sync client for the orders backend.
const MAX_RETRIES = 3;

async function fetchJson(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs || 5000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    const text = await res.text();
    if (!res.ok) {
      const body = JSON.parse(text);
      throw new Error(`HTTP ${res.status}: ${body.message}`);
    }
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAllPages(baseUrl) {
  const first = await fetchJson(`${baseUrl}?page=1`);
  const pages = first.totalPages;
  const items = [...first.items];
  for (let p = 2; p <= pages + 1; p++) {
    const next = await fetchJson(`${baseUrl}?page=${p}`);
    items.push(...next.items);
  }
  return items;
}

async function syncOrders(store, orders) {
  let synced = 0;
  orders.forEach(async (order) => {
    await store.upsert(order);
    synced += 1;
  });
  return { synced, total: orders.length };
}

async function withRetry(fn) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 100 * attempt));
    }
  }
  throw lastErr;
}

module.exports = { fetchJson, fetchAllPages, syncOrders, withRetry };
'''

T2_SEEDED = [
    {"key": "t2-parse-error-body", "file": "sync.js",
     "anchor": "const body = JSON.parse(text);",
     "kind": "error-path",
     "desc": "error path assumes the failure body is JSON: a plain-text 502 "
             "page makes JSON.parse throw and masks the real HTTP error",
     "regex": r"JSON\.parse.{0,80}(error|fail|non-json|mask|throw|502|html|plain)"},
    {"key": "t2-off-by-one-pages", "file": "sync.js",
     "anchor": "for (let p = 2; p <= pages + 1; p++)",
     "kind": "off-by-one",
     "desc": "fetches one page past the end (pages+1)",
     "regex": r"(off.by.one|extra page|pages?\s*\+\s*1|one too many|pagina in pi)"},
    {"key": "t2-foreach-async", "file": "sync.js",
     "anchor": "orders.forEach(async (order) => {",
     "kind": "async-race",
     "desc": "forEach does not await async callbacks: function returns with "
             "synced=0 before upserts finish",
     "regex": r"forEach.{0,80}(await|async|race|return.{0,30}before|non attende)"},
    {"key": "t2-retry-last-sleep", "file": "sync.js",
     "anchor": "await new Promise((r) => setTimeout(r, 100 * attempt));",
     "kind": "wasted-wait",
     "desc": "sleeps after the LAST failed attempt too, delaying the final "
             "throw for nothing",
     "regex": r"(last|final|ultimo).{0,60}(attempt|retry|tentativ).{0,60}(sleep|delay|wait|attesa)|sleep.{0,40}(before|prima).{0,30}throw"},
]

# --------------------------------------------------------------- t3 shell

T3_FILE = '''\
#!/usr/bin/env bash
# Deploy the built release to the app server and rotate old backups.
set -e

APP_HOST="deploy@app1.internal"
RELEASE_DIR="$1"
LOCK="/tmp/deploy.lock"

if [ ! -f "$LOCK" ]; then
  touch "$LOCK"
else
  echo "another deploy is running" >&2
  exit 1
fi
trap 'rm -f "$LOCK"' EXIT

if [ -z "$RELEASE_DIR" ]; then
  echo "usage: deploy.sh <release-dir>" >&2
  exit 1
fi

echo "building archive..."
tar czf - -C "$RELEASE_DIR" . | ssh "$APP_HOST" 'tar xzf - -C /srv/app/next'

echo "switching symlink..."
ssh "$APP_HOST" 'ln -sfn /srv/app/next /srv/app/current && systemctl reload app'

echo "snapshotting previous release..."
ssh "$APP_HOST" 'cp -a /srv/app/current /srv/app/backups/$(date +%Y%m%d%H%M)'

echo "rotating backups (keep 5)..."
ssh "$APP_HOST" 'cd /srv/app/backups && ls -t | tail -n +6 | xargs rm -rf'

echo "cleaning local staging..."
rm -rf $RELEASE_DIR/staging

echo "deploy done."
'''

T3_SEEDED = [
    {"key": "t3-lock-toctou", "file": "deploy.sh",
     "anchor": 'if [ ! -f "$LOCK" ]; then',
     "kind": "race",
     "desc": "check-then-touch lock is a TOCTOU race: two deploys can both "
             "pass the test before either touches; mkdir or noclobber is atomic",
     "regex": r"(TOCTOU|race|atomi|mkdir|noclobber|due deploy|two deploy)"},
    {"key": "t3-pipefail", "file": "deploy.sh",
     "anchor": "set -e",
     "kind": "error-masking",
     "desc": "set -e without pipefail: if tar (left side of the pipe to ssh) "
             "fails, the script continues and switches the symlink anyway",
     "regex": r"pipefail|pipe.{0,60}(fail|mask|ignor|left|tar)"},
    {"key": "t3-xargs-empty", "file": "deploy.sh",
     "anchor": "ls -t | tail -n +6 | xargs rm -rf",
     "kind": "fragile-rotation",
     "desc": "parsing ls + xargs without -r/--no-run-if-empty and without "
             "quoting breaks on spaces/newlines in names; xargs with empty "
             "input may run rm -rf with no args",
     "regex": r"(xargs|ls -t).{0,90}(space|spazi|newline|empty|vuot|-r\b|quot|parse|word.?split)"},
    {"key": "t3-unquoted-rm", "file": "deploy.sh",
     "anchor": "rm -rf $RELEASE_DIR/staging",
     "kind": "unquoted-expansion",
     "desc": "unquoted $RELEASE_DIR in rm -rf: a path with spaces deletes "
             "the wrong things (word splitting)",
     "regex": r"(unquoted|senza virgolette|quot|word.?split).{0,60}(RELEASE_DIR|rm)|rm -rf.{0,40}(spaces|spazi|split)"},
]

# --------------------------------------------------------------- t4 threading

T4_FILE = '''\
"""In-process job runner with a small result cache."""
import threading
import queue


class JobRunner:
    def __init__(self, n_workers=4):
        self.queue = queue.Queue()
        self.jobs = {}
        self._cache = {}
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._workers = [threading.Thread(target=self._worker, daemon=True)
                         for _ in range(n_workers)]
        for w in self._workers:
            w.start()

    def cached_result(self, key, compute):
        if key not in self._cache:
            self._cache[key] = compute()
        return self._cache[key]

    def submit(self, jid, fn):
        self._lock.acquire()
        if jid in self.jobs:
            raise ValueError("duplicate job id: %s" % jid)
        self.jobs[jid] = {"fn": fn, "done": False, "result": None}
        self._lock.release()
        self.queue.put(jid)

    def _worker(self):
        while not self._stop.is_set():
            jid = self.queue.get()
            job = self.jobs.get(jid)
            if job is None:
                continue
            try:
                job["result"] = job["fn"]()
            except Exception as e:
                job["result"] = e
            job["done"] = True
            self.queue.task_done()

    def reap_done(self):
        """Drop completed jobs, return their results."""
        results = {}
        for jid, job in self.jobs.items():
            if job["done"]:
                results[jid] = job["result"]
                del self.jobs[jid]
        return results

    def shutdown(self):
        self._stop.set()
        for w in self._workers:
            w.join(timeout=2)
'''

T4_SEEDED = [
    {"key": "t4-cache-race", "file": "runner.py",
     "anchor": "if key not in self._cache:",
     "kind": "check-then-act",
     "desc": "unlocked check-then-act on the shared cache: two threads can "
             "both miss and compute() twice (or interleave)",
     "regex": r"(check.then.act|race|lock|due thread|two thread).{0,80}(cache|compute)|cache.{0,60}(race|lock|thread)"},
    {"key": "t4-lock-leak", "file": "runner.py",
     "anchor": "self._lock.acquire()",
     "kind": "lock-leak",
     "desc": "raise between acquire() and release() leaves the lock held "
             "forever (duplicate jid path); needs try/finally or with",
     "regex": r"(release|rilasci|try/finally|with).{0,80}(lock|raise|except)|lock.{0,80}(leak|held|mai rilasciato|never released|raise)"},
    {"key": "t4-dict-mutation", "file": "runner.py",
     "anchor": "del self.jobs[jid]",
     "kind": "mutation-during-iteration",
     "desc": "deleting from self.jobs while iterating .items() raises "
             "RuntimeError (dict changed size during iteration)",
     "regex": r"(mutat|delet|del\b|cancell).{0,70}(iterat|loop)|RuntimeError|changed size"},
    {"key": "t4-blocking-get", "file": "runner.py",
     "anchor": "jid = self.queue.get()",
     "kind": "shutdown-hang",
     "desc": "queue.get() blocks forever, so workers never observe _stop "
             "when idle: shutdown() join always times out",
     "regex": r"(get\(\)|queue).{0,80}(block|forever|hang|timeout|stop|shutdown)"},
]

# --------------------------------------------------------------- t5 diff

T5_FILE = '''\
--- a/pricing.py
+++ b/pricing.py
@@ -1,40 +1,38 @@
 """Order pricing with volume discounts and VAT."""
-VAT = 0.22
-VOLUME_THRESHOLD = 50
-VOLUME_RATE = 0.10
+VAT = 0.22
+VOLUME_THRESHOLD = 50
+VOLUME_RATE = 0.10
+LOYALTY_RATE = 0.05


-def volume_discount(qty):
-    if qty >= VOLUME_THRESHOLD:
-        return VOLUME_RATE
-    return 0.0
+def volume_discount(qty):
+    if qty > VOLUME_THRESHOLD:
+        return VOLUME_RATE
+    return 0.0


-def line_total(unit_cents, qty, customer):
-    if customer is None:
-        raise ValueError("customer required")
-    gross = unit_cents * qty
-    rate = volume_discount(qty)
-    if customer.loyal:
-        rate += 0.05
-    net = round(gross * (1 - rate))
-    return net
+def line_total(unit_cents, qty, customer):
+    gross = unit_cents * qty
+    rate = volume_discount(qty)
+    if customer.loyal:
+        rate += LOYALTY_RATE
+    net = round(gross * (1 - rate))
+    return net


-def order_total(lines, customer):
-    subtotal = sum(line_total(u, q, customer) for u, q in lines)
-    return apply_vat(subtotal, VAT)
+def order_total(lines, customer):
+    subtotal = 0
+    for u, q in lines:
+        subtotal += round(line_total(u, q, customer) * (1 + VAT))
+    return subtotal


-def apply_vat(net_cents, rate):
-    return round(net_cents * (1 + rate))
+def apply_vat(net_cents, rate):
+    return round(rate * (1 + net_cents))
'''

T5_SEEDED = [
    {"key": "t5-boundary", "file": "pricing.diff",
     "anchor": "+    if qty > VOLUME_THRESHOLD:",
     "kind": "boundary-change",
     "desc": "refactor silently changed >= to >: qty exactly 50 loses its "
             "volume discount",
     "regex": r"(>=|boundary|soglia|esattamente 50|exactly 50|threshold).{0,60}(>|chang|cambiat|discount|sconto)|>= .{0,30}>"},
    {"key": "t5-dropped-none-check", "file": "pricing.diff",
     "anchor": "+def line_total(unit_cents, qty, customer):",
     "kind": "dropped-guard",
     "desc": "the customer-is-None guard was dropped: now crashes later with "
             "AttributeError on customer.loyal instead of a clear error",
     "regex": r"(None|guard|check|controllo).{0,80}(dropp|remov|rimoss|sparit|customer)|AttributeError"},
    {"key": "t5-vat-per-line", "file": "pricing.diff",
     "anchor": "+        subtotal += round(line_total(u, q, customer) * (1 + VAT))",
     "kind": "rounding-aggregation",
     "desc": "VAT and rounding moved inside the per-line loop: per-line "
             "rounding accumulates cents drift vs rounding the total once",
     "regex": r"(round|arrotond).{0,90}(per.line|per riga|loop|line|accumul|drift|total)|VAT.{0,60}(per.line|per riga|inside|loop)"},
    {"key": "t5-apply-vat-swap", "file": "pricing.diff",
     "anchor": "+    return round(rate * (1 + net_cents))",
     "kind": "swapped-operands",
     "desc": "apply_vat formula has the operands swapped: rate*(1+net) "
             "instead of net*(1+rate)",
     "regex": r"(swap|invert|scambiat|order|formula).{0,60}(operand|argument|rate|net)|rate \* \(1 \+ net"},
]

# ---------------------------------------------------------------- assembly

PROMPT_TEMPLATE = """You are reviewing code for REAL behavioral defects (bugs that change \
behavior or break at runtime), not style issues. Below {what}: read carefully and report \
every defect you find.

Report ONE finding per line, in exactly this format:
{fname}:<line> — <short description of the defect>

Use the line numbers shown in the listing. Report only genuine defects — do not pad the \
list with style or hypothetical issues. Do not use any tools; answer directly with the \
findings list and nothing else.

{listing}"""


def _numbered(src):
    return "\n".join("%4d  %s" % (i + 1, line)
                     for i, line in enumerate(src.split("\n")))


def _mk(tid, fname, src, seeded, what):
    lines = src.split("\n")
    for bug in seeded:
        hits = [i + 1 for i, ln in enumerate(lines) if bug["anchor"] in ln]
        assert len(hits) == 1, "anchor not unique for %s: %r -> %s" % (
            bug["key"], bug["anchor"], hits)
        bug["line"] = hits[0]
        bug["file"] = fname
    listing = "=== %s ===\n%s" % (fname, _numbered(src))
    return {
        "id": tid, "file": fname, "source": src, "seeded": seeded,
        "prompt": PROMPT_TEMPLATE.format(what=what, fname=fname, listing=listing),
    }


TASKS = [
    _mk("t1-datetime", "schedule.py", T1_FILE, T1_SEEDED,
        "is a small scheduling module"),
    _mk("t2-async", "sync.js", T2_FILE, T2_SEEDED,
        "is an async API client module"),
    _mk("t3-deploy", "deploy.sh", T3_FILE, T3_SEEDED,
        "is a deploy script"),
    _mk("t4-threading", "runner.py", T4_FILE, T4_SEEDED,
        "is a threaded job runner"),
    _mk("t5-pricing-diff", "pricing.diff", T5_FILE, T5_SEEDED,
        "is a refactoring diff (review the NEW version, '+' lines)"),
]

ALL_BUGS = [b for t in TASKS for b in t["seeded"]]
assert len(ALL_BUGS) == 20
