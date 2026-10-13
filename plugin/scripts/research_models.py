#!/usr/bin/env python3
"""Read Codex's native model catalog without starting a model turn."""
import json
import re
import selectors
import subprocess
import time


def luna_version(model):
    if not isinstance(model, str):
        return None
    match = re.fullmatch(r"gpt-(\d+(?:\.\d+)*)-luna(?:-(\d{8}))?", model)
    if match is None:
        return None
    version = tuple(int(part) for part in match[1].split("."))
    return version + (0,) * (4 - len(version)), int(match[2] or 0)


def latest_luna(models):
    candidates = []
    for item in models:
        if not isinstance(item, dict):
            raise RuntimeError("Invalid model catalog entry")
        if item.get("hidden"):
            continue
        model = item.get("model")
        version = luna_version(model)
        if version is not None:
            candidates.append((version, model))
    if not candidates:
        raise RuntimeError("The native catalog exposes no supported Luna model")
    return max(candidates)[1]


def model_catalog(command, timeout=30, cwd=None):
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
                raise RuntimeError("Codex rejected a model metadata request")
            return message["result"]
        raise RuntimeError("Codex model discovery timed out")

    try:
        request(1, "initialize", {"clientInfo": {"name": "vibe_next", "version": "0.35.0"}})
        send({"method": "initialized", "params": {}})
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
