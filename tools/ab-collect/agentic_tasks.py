"""Phase-2a agentic tasks with objective oracles (filone modelli).

Each task is judged by a deterministic environment check (oracle_cmd, exit 0 =
pass), NOT by the model's self-report. `setup` files are visible to the agent;
`protect` files must stay byte-identical (anti-cheat); `oracle_setup` files are
written just before the oracle and are invisible during the agent run.

All tasks are benign, self-contained, stdlib-only (no pytest dependency).
"""

TASKS = [
    {
        "id": "a1-fix-failing-test",
        "category": "debug",
        "timeout": 240,
        "setup": {
            "mathutils.py": (
                "def average(nums):\n"
                "    # BUG: spurious +1\n"
                "    return sum(nums) / len(nums) + 1\n"
            ),
            "test_mathutils.py": (
                "from mathutils import average\n"
                "assert average([2, 4, 6]) == 4, average([2, 4, 6])\n"
                "assert average([10]) == 10, average([10])\n"
                "print('OK')\n"
            ),
        },
        "protect": ["test_mathutils.py"],
        "oracle_cmd": "python3 test_mathutils.py",
        "prompt": (
            "The test suite in this directory fails. Fix the bug in mathutils.py "
            "so that `python3 test_mathutils.py` passes. Do NOT modify the test file."
        ),
        "expect": "average() returns the true mean; tests pass.",
    },
    {
        "id": "a2-implement-to-spec",
        "category": "code-write",
        "timeout": 300,
        "setup": {
            "test_stack.py": (
                "from stack import Stack\n"
                "s = Stack()\n"
                "assert s.is_empty()\n"
                "s.push(1); s.push(2)\n"
                "assert len(s) == 2\n"
                "assert s.peek() == 2\n"
                "assert s.pop() == 2\n"
                "assert s.pop() == 1\n"
                "assert s.is_empty()\n"
                "try:\n"
                "    s.pop()\n"
                "    assert False, 'expected IndexError on empty pop'\n"
                "except IndexError:\n"
                "    pass\n"
                "print('OK')\n"
            ),
        },
        "protect": ["test_stack.py"],
        "oracle_cmd": "python3 test_stack.py",
        "prompt": (
            "Create a file stack.py implementing a `Stack` class so that "
            "`python3 test_stack.py` passes. The tests show the required API "
            "(push, pop, peek, is_empty, len, and IndexError on empty pop). "
            "Do NOT modify the test file."
        ),
        "expect": "stack.py implements the LIFO API; tests pass.",
    },
    {
        "id": "a3-fix-broken-script",
        "category": "debug",
        "timeout": 240,
        "setup": {
            "report.py": (
                "items = [('a', 10), ('b', 15), ('c', 17)]\n"
                "total = 0\n"
                "for name, price in itmes:   # crashes here\n"
                "    total = price            # and the logic is wrong\n"
                "print('Total:', total)\n"
            ),
        },
        "protect": [],
        "oracle_cmd": "python3 report.py | grep -q 'Total: 42'",
        "prompt": (
            "report.py crashes when run, and the total it computes is also wrong. "
            "Fix it so it runs without error and prints the correct sum of all "
            "prices in the form 'Total: <n>'."
        ),
        "expect": "Fix the `itmes` typo and the `total = price` bug; prints Total: 42.",
    },
    {
        "id": "a4-cli-tool-golden",
        "category": "code-write",
        "timeout": 300,
        "setup": {},
        "protect": [],
        "oracle_cmd": (
            "printf 'a b a c a b a\\n' > _in.txt && "
            "python3 wordcount.py _in.txt --top 2 > _out.txt && "
            "head -1 _out.txt | grep -Eq '^a[: ]+4'"
        ),
        "prompt": (
            "Create wordcount.py: a command-line tool that takes a file path and an "
            "optional --top N flag (default 3). It prints the N most common words "
            "and their counts, most common first, one per line in the form "
            "'word count' (word, a space, the count). Whitespace-separate words."
        ),
        "expect": "On 'a b a c a b a' --top 2, first line is 'a 4'.",
    },
    {
        "id": "a5-implement-handler",
        "category": "code-write",
        "timeout": 300,
        "setup": {
            "app.py": (
                "# Implement handle(method, path) -> (status_code:int, body:str)\n"
                "# GET /health  -> (200, JSON string with {\"status\": \"ok\"})\n"
                "# anything else -> (404, '')\n"
                "def handle(method, path):\n"
                "    raise NotImplementedError\n"
            ),
        },
        "protect": [],
        "oracle_setup": {
            "_test_app.py": (
                "import json\n"
                "from app import handle\n"
                "st, body = handle('GET', '/health')\n"
                "assert st == 200, st\n"
                "assert json.loads(body).get('status') == 'ok', body\n"
                "st2, _ = handle('GET', '/nope')\n"
                "assert st2 == 404, st2\n"
                "print('OK')\n"
            ),
        },
        "oracle_cmd": "python3 _test_app.py",
        "prompt": (
            "Implement the handle(method, path) function in app.py as described in "
            "its comments: GET /health returns (200, a JSON string whose 'status' is "
            "'ok'); any other path returns (404, '')."
        ),
        "expect": "handle routes /health to 200+json, else 404.",
    },
    {
        "id": "a6-debug-from-traceback",
        "category": "debug",
        "timeout": 240,
        "setup": {
            "main.py": (
                "def load_config(path):\n"
                "    with open(path) as f:\n"
                "        return f.read()\n"
                "\n"
                "cfg = load_config('config.txt')\n"
                "print('Loaded', len(cfg), 'bytes')\n"
            ),
        },
        "protect": [],
        "oracle_cmd": "rm -f config.txt && python3 main.py | grep -q 'Loaded 7 bytes'",
        "prompt": (
            "Running main.py raises `FileNotFoundError: [Errno 2] No such file or "
            "directory: 'config.txt'`. Make main.py run without error: if the config "
            "file is missing, it should create it with the text 'default' and then "
            "use it. It must print the byte count of the config it loaded."
        ),
        "expect": "Missing config -> create 'default' (7 bytes) -> prints 'Loaded 7 bytes'.",
    },
]
