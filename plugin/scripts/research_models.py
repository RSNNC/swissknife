#!/usr/bin/env python3
"""Read native Codex model/hook metadata without starting a model turn."""
import json
import re
import selectors
import subprocess
import time
from contextlib import contextmanager


def family_version(model, family):
    if not isinstance(model, str):
        return None
    match = re.fullmatch(rf"gpt-(\d+(?:\.\d+)*)-{re.escape(family)}(?:-(\d{{8}}))?", model)
    if match is None:
        return None
    version = tuple(int(part) for part in match[1].split("."))
    return version + (0,) * (4 - len(version)), int(match[2] or 0)


def latest_model(models, family):
    """The newest visible model of a family; never one of another family."""
    candidates = []
    for item in models:
        if not isinstance(item, dict):
            raise RuntimeError("Invalid model catalog entry")
        if item.get("hidden"):
            continue
        model = item.get("model")
        version = family_version(model, family)
        if version is not None:
            candidates.append((version, model))
    if not candidates:
        raise RuntimeError(f"The native catalog exposes no supported {family.capitalize()} model")
    return max(candidates)[1]


@contextmanager
def metadata_session(command, timeout=30, cwd=None):
    process = subprocess.Popen(
        [*command, "app-server"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL, text=True, cwd=cwd,
    )
    selector = selectors.DefaultSelector()
    selector.register(process.stdout, selectors.EVENT_READ)
    deadline = time.monotonic() + timeout

    def send(message):
        process.stdin.write(json.dumps(message) + "\n")
        process.stdin.flush()

    def request(request_id, method, params):
        send({"id": request_id, "method": method, "params": params})
        while time.monotonic() < deadline:
            if not selector.select(max(0, deadline - time.monotonic())):
                break
            line = process.stdout.readline()
            if not line:
                break
            try:
                message = json.loads(line)
            except ValueError:
                continue
            if message.get("id") != request_id:
                continue
            if "error" in message:
                raise RuntimeError(f"Codex rejected {method} metadata")
            return message["result"]
        raise RuntimeError(f"Codex {method} metadata timed out")

    try:
        request(1, "initialize", {"clientInfo": {"name": "swissknife", "version": "0.40.2"},
                                  "capabilities": {"experimentalApi": True}})
        send({"method": "initialized", "params": {}})
        yield request
    finally:
        selector.close()
        process.terminate()
        try:
            process.wait(timeout=3)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
        for stream in (process.stdin, process.stdout):
            stream.close()


def model_catalog(command, timeout=30, cwd=None):
    with metadata_session(command, timeout, cwd) as request:
        models, cursor, seen = [], None, set()
        for page in range(100):
            params = {"limit": 100, "includeHidden": False}
            if cursor:
                params["cursor"] = cursor
            result = request(page + 2, "model/list", params)
            if not isinstance(result, dict) or not isinstance(result.get("data"), list):
                raise RuntimeError("Invalid model catalog response")
            models.extend(result["data"])
            cursor = result.get("nextCursor")
            if not cursor:
                return models
            if cursor in seen:
                raise RuntimeError("Codex repeated a model catalog cursor")
            seen.add(cursor)
        raise RuntimeError("Codex model catalog exceeded the pagination limit")
