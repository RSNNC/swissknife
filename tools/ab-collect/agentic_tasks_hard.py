"""Phase-2a HARD agentic tasks designed to DISCRIMINATE (filone modelli).

The first phase-2a set hit a ceiling (36/36 pass). These are harder: each
shows the agent a MINIMAL spec but is graded by a HIDDEN test (oracle_setup,
invisible during the run) covering many tricky edge cases. The point is to
make weaker models fail bare so we can see (a) the capability gap and (b)
whether the plan->verify scaffolding rescues failures.

All benign, stdlib-only. Oracles pre-validated (raw fails, reference passes)
before any agent budget is spent.
"""

TASKS = [
    {
        "id": "h1-int-ranges",
        "category": "code-write",
        "timeout": 360,
        "setup": {
            "test_ranges_basic.py": (
                "from ranges import parse_int_ranges\n"
                "assert parse_int_ranges('1-3,5') == [1, 2, 3, 5]\n"
                "assert parse_int_ranges('') == []\n"
                "print('basic OK')\n"
            ),
        },
        "protect": ["test_ranges_basic.py"],
        "oracle_setup": {
            "_hidden.py": (
                "from ranges import parse_int_ranges as p\n"
                "assert p('1-3,5,7-9') == [1,2,3,5,7,8,9]\n"
                "assert p('') == []\n"
                "assert p(' 1 - 3 , 5 ') == [1,2,3,5]\n"
                "assert p('3,1,2') == [1,2,3]\n"
                "assert p('1-3,2-4') == [1,2,3,4]\n"
                "assert p('5,5,5') == [5]\n"
                "assert p('10-10') == [10]\n"
                "try:\n    p('5-3'); assert False\nexcept ValueError: pass\n"
                "try:\n    p('x'); assert False\nexcept ValueError: pass\n"
                "try:\n    p('1-'); assert False\nexcept ValueError: pass\n"
                "print('OK')\n"
            ),
        },
        "oracle_cmd": "python3 _hidden.py",
        "prompt": (
            "Implement parse_int_ranges(s) in ranges.py. The input is a comma-"
            "separated list of integers and inclusive 'a-b' ranges, e.g. "
            "'1-3,5,7-9' -> [1,2,3,5,7,8,9]. Return a SORTED list of DISTINCT "
            "integers. Requirements: tolerate surrounding and internal whitespace "
            "('1 - 3, 5'); merge/dedupe overlapping or out-of-order ranges; a "
            "reversed range like '5-3' raises ValueError; an empty string returns "
            "[]; any malformed token (e.g. 'x' or '1-') raises ValueError."
        ),
        "expect": "Handles whitespace, overlap/dedupe, reversed->ValueError, malformed->ValueError.",
    },
    {
        "id": "h2-lru-bug",
        "category": "debug",
        "timeout": 360,
        "setup": {
            "lru.py": (
                "class LRU:\n"
                "    def __init__(self, cap):\n"
                "        self.cap = cap\n"
                "        self.d = {}\n"
                "    def get(self, k):\n"
                "        return self.d.get(k)            # BUG: get does not refresh recency\n"
                "    def put(self, k, v):\n"
                "        if k not in self.d and len(self.d) >= self.cap:\n"
                "            del self.d[next(iter(self.d))]  # BUG: evicts by insertion, not LRU\n"
                "        self.d[k] = v\n"
            ),
        },
        "protect": [],
        "oracle_setup": {
            "_hidden.py": (
                "from lru import LRU\n"
                "c = LRU(2)\n"
                "c.put('a',1); c.put('b',2)\n"
                "assert c.get('a') == 1\n"
                "c.put('c',3)\n"
                "assert c.get('b') is None, 'b (LRU) should have been evicted'\n"
                "assert c.get('a') == 1 and c.get('c') == 3\n"
                "c = LRU(2)\n"
                "c.put(1,1); c.put(2,2); c.get(1); c.put(3,3)\n"
                "assert c.get(2) is None and c.get(1) == 1 and c.get(3) == 3\n"
                "print('OK')\n"
            ),
        },
        "oracle_cmd": "python3 _hidden.py",
        "prompt": (
            "lru.py is meant to be a fixed-capacity LRU cache but it is buggy. A "
            "correct LRU treats BOTH get() and put() as a use, and when full "
            "evicts the LEAST recently used entry. Fix lru.py so it behaves as a "
            "correct LRU. Keep the class name LRU and the get/put methods."
        ),
        "expect": "get refreshes recency; eviction is true-LRU, not insertion order.",
    },
    {
        "id": "h3-soft-delete-multifile",
        "category": "code-write",
        "timeout": 420,
        "setup": {
            "store.py": (
                "class Store:\n"
                "    def __init__(self):\n"
                "        self.rows = {}\n"
                "    def add(self, id, name):\n"
                "        self.rows[id] = {'id': id, 'name': name}\n"
                "    def get(self, id):\n"
                "        return self.rows.get(id)\n"
                "    def all(self):\n"
                "        return list(self.rows.values())\n"
            ),
            "service.py": (
                "from store import Store\n"
                "class Service:\n"
                "    def __init__(self):\n"
                "        self.store = Store()\n"
                "    def create(self, id, name):\n"
                "        self.store.add(id, name); return id\n"
                "    def fetch(self, id):\n"
                "        return self.store.get(id)\n"
                "    def list_all(self):\n"
                "        return self.store.all()\n"
            ),
            "test_basic.py": (
                "from service import Service\n"
                "s = Service(); s.create(1, 'a')\n"
                "assert s.fetch(1)['name'] == 'a'\n"
                "print('basic OK')\n"
            ),
        },
        "protect": ["test_basic.py"],
        "oracle_setup": {
            "_hidden.py": (
                "from service import Service\n"
                "s = Service()\n"
                "s.create(1,'a'); s.create(2,'b'); s.create(3,'c')\n"
                "s.delete(2)\n"
                "assert s.fetch(2) is None\n"
                "assert {r['id'] for r in s.list_all()} == {1,3}\n"
                "s.restore(2)\n"
                "assert s.fetch(2)['name'] == 'b'\n"
                "assert {r['id'] for r in s.list_all()} == {1,2,3}\n"
                "s.delete(1); s.delete(1)\n"
                "assert s.fetch(1) is None\n"
                "assert {r['id'] for r in s.list_all()} == {2,3}\n"
                "print('OK')\n"
            ),
        },
        "oracle_cmd": "python3 _hidden.py",
        "prompt": (
            "Add SOFT DELETE across store.py and service.py, consistently. Add "
            "Service.delete(id) that marks a row deleted without removing it, and "
            "Service.restore(id) that un-deletes it. After deletion fetch(id) must "
            "return None and list_all() must exclude the row; restore brings it "
            "back. delete on an already-deleted row is a no-op. Non-deleted "
            "behavior is unchanged and test_basic.py must still pass."
        ),
        "expect": "Consistent soft-delete/restore across both files; idempotent delete.",
    },
    {
        "id": "h4-robust-parse-recovery",
        "category": "debug",
        "timeout": 360,
        "setup": {
            "data.csv": (
                "name,age\n"
                "alice,30\n"
                "bob,notanumber\n"
                "carol,\n"
                "dave,20\n"
            ),
        },
        "protect": [],
        "oracle_setup": {
            "data.csv": (
                "name,age\n"
                "a,10\n"
                "b,oops\n"
                "c,\n"
                "d,20\n"
                "e,30\n"
                ",40\n"
            ),
        },
        "oracle_cmd": "python3 avg_age.py | grep -q 'Average: 25'",
        "prompt": (
            "Write avg_age.py that reads data.csv (header 'name,age') and prints "
            "the average age over rows that have a VALID integer age, ignoring "
            "rows whose age is missing or non-numeric. Print exactly "
            "'Average: <n>' with <n> rounded to the nearest integer. It must not "
            "crash on malformed rows."
        ),
        "expect": "Skips non-numeric/empty ages robustly; on the hidden file avg(10,20,30,40)=25.",
    },
    {
        "id": "h5-expr-evaluator",
        "category": "code-write",
        "timeout": 420,
        "setup": {
            "test_calc_basic.py": (
                "from calc import evaluate\n"
                "assert evaluate('1+2*3') == 7\n"
                "assert evaluate('(1+2)*3') == 9\n"
                "print('basic OK')\n"
            ),
        },
        "protect": ["test_calc_basic.py"],
        "oracle_setup": {
            "_hidden.py": (
                "from calc import evaluate as e\n"
                "assert e('1+2*3') == 7\n"
                "assert e('(1+2)*3') == 9\n"
                "assert e('2*(3+4)-5') == 9\n"
                "assert e('10/4') == 2.5\n"
                "assert e('-3+5') == 2\n"
                "assert e('2*-3') == -6\n"
                "assert e(' ( 1 + 2 ) * ( 3 + 4 ) ') == 21\n"
                "assert e('2*(2*(2+1))') == 12\n"
                "try:\n    e('1/0'); assert False\nexcept ZeroDivisionError: pass\n"
                "try:\n    e('1+'); assert False\nexcept ValueError: pass\n"
                "try:\n    e('(1+2'); assert False\nexcept ValueError: pass\n"
                "print('OK')\n"
            ),
        },
        "oracle_cmd": "python3 _hidden.py",
        "prompt": (
            "Implement evaluate(expr) in calc.py: evaluate an arithmetic "
            "expression string supporting + - * /, parentheses, and unary minus, "
            "with standard precedence. Whitespace is ignored. Division by zero "
            "raises ZeroDivisionError; a malformed expression raises ValueError. "
            "Do NOT use eval() or exec()."
        ),
        "expect": "Recursive-descent: precedence, parens, unary minus, error handling, no eval.",
    },
    {
        "id": "h6-topo-resolver",
        "category": "code-write",
        "timeout": 420,
        "setup": {
            "test_resolver_basic.py": (
                "from resolver import resolve\n"
                "order = resolve({'a': ['b'], 'b': []})\n"
                "assert order.index('b') < order.index('a')\n"
                "print('basic OK')\n"
            ),
        },
        "protect": ["test_resolver_basic.py"],
        "oracle_setup": {
            "_hidden.py": (
                "from resolver import resolve\n"
                "deps = {'a':['b','c'], 'b':['d'], 'c':['d'], 'd':[], 'e':['a']}\n"
                "order = resolve(deps)\n"
                "assert sorted(order) == sorted(deps), order\n"
                "pos = {n: i for i, n in enumerate(order)}\n"
                "for n, ds in deps.items():\n"
                "    for d in ds:\n"
                "        assert pos[d] < pos[n], (d, n, order)\n"
                "try:\n    resolve({'x':['y'], 'y':['x']}); assert False\nexcept ValueError: pass\n"
                "assert resolve({'z': []}) == ['z']\n"
                "print('OK')\n"
            ),
        },
        "oracle_cmd": "python3 _hidden.py",
        "prompt": (
            "Implement resolve(deps) in resolver.py. deps maps each task name to a "
            "list of the task names it depends on (every referenced task also "
            "appears as a key). Return a list containing every task exactly once, "
            "ordered so each task comes AFTER all of its dependencies (a valid "
            "topological order). If the dependencies contain a cycle, raise "
            "ValueError. Tasks may otherwise appear in any valid position."
        ),
        "expect": "Topological order (deps precede dependents) + cycle -> ValueError.",
    },
]
