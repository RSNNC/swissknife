#!/usr/bin/env python3
"""Update only Swissknife through each host's native plugin manager."""
import argparse
import contextlib
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPOSITORY = "https://github.com/RSNNC/swissknife.git"
CHANNEL = "stable"
SELECTOR = "swissknife@swissknife"
SETTINGS = Path.home() / ".config" / "swissknife" / "updates.json"
CODEX_UPDATES = ("Codex upgrades the Swissknife Git marketplace by itself at every session start; "
                 "after a release, approve the changed hooks once in /hooks (t trusts all) or run "
                 "python3 tools/update.py codex")


def read_settings(path=None):
    path = path or SETTINGS
    data = json.loads(path.read_text()) if path.exists() else {}
    if not isinstance(data, dict):
        raise ValueError("Swissknife update settings must be an object")
    return data


def write_settings(data, path=None):
    path = path or SETTINGS
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as stream:
        json.dump(data, stream, indent=2)
        stream.write("\n")
        temporary = Path(stream.name)
    os.replace(temporary, path)


@contextlib.contextmanager
def update_lock(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a+b") as stream:
        if os.name == "nt":
            import msvcrt
            stream.seek(0)
            if not stream.read(1):
                stream.write(b"0")
                stream.flush()
            stream.seek(0)
            try:
                msvcrt.locking(stream.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError:
                raise RuntimeError("Another Swissknife update is running") from None
        else:
            import fcntl
            try:
                fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise RuntimeError("Another Swissknife update is running") from None
        try:
            yield
        finally:
            if os.name == "nt":
                stream.seek(0)
                msvcrt.locking(stream.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.flock(stream, fcntl.LOCK_UN)


class Native:
    def __init__(self, command, timeout=55):
        self.command = command
        self.deadline = time.monotonic() + timeout

    def run(self, *args, as_json=False):
        remaining = self.deadline - time.monotonic()
        if remaining <= 0:
            raise RuntimeError("Plugin update time budget exceeded")
        result = subprocess.run([*self.command, *args], capture_output=True, text=True,
                                timeout=remaining, env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
        if result.returncode:
            # Keep native diagnostics visible; never report a failed refresh as current.
            raise RuntimeError(result.stderr.strip() or result.stdout.strip() or "Native plugin command failed")
        return json.loads(result.stdout) if as_json else result.stdout.strip()

    @contextlib.contextmanager
    def codex_metadata(self):
        from research_models import metadata_session
        remaining = self.deadline - time.monotonic()
        if remaining <= 0:
            raise RuntimeError("Plugin update time budget exceeded")
        with metadata_session(self.command, timeout=remaining) as request:
            yield request


def same_repository(source):
    return str(source).removesuffix(".git").rstrip("/") in {
        REPOSITORY.removesuffix(".git"), "git@github.com:RSNNC/swissknife", "RSNNC/swissknife"}


def codex_marketplace(native):
    entries = native.run("plugin", "marketplace", "list", "--json", as_json=True)["marketplaces"]
    matches = [item for item in entries if item.get("name") == "swissknife"]
    if len(matches) != 1:
        raise RuntimeError("Swissknife Git marketplace is not configured; run tools/update.py codex --enable-auto")
    return matches[0]


def codex_installed(native):
    entries = native.run("plugin", "list", "--marketplace", "swissknife", "--json", as_json=True)["installed"]
    matches = [entry for entry in entries if entry.get("pluginId") == SELECTOR]
    return matches[0] if len(matches) == 1 else None


def codex_channel(native, *, configure=False):
    with native.codex_metadata() as request:
        snapshot = request(2, "config/read", {"includeLayers": True})
        entry = snapshot["config"].get("marketplaces", {}).get("swissknife", {})
        if entry.get("source_type") == "git":
            if not same_repository(entry.get("source")):
                raise RuntimeError("Swissknife marketplace source was changed; leaving it intact")
            if entry.get("ref") == CHANNEL:
                return
            if not configure:
                raise RuntimeError("Swissknife marketplace does not follow stable; run tools/update.py codex --enable-auto")
            # Adding the same Git repository with another ref is rejected by
            # Codex. Change only the owned ref via its native config writer;
            # never remove the marketplace or uninstall plugins to migrate it.
            origins = snapshot.get("origins", {})
            origin = origins.get("marketplaces.swissknife.ref") or origins.get("marketplaces.swissknife.source", {})
            layer = origin.get("name", {})
            if layer.get("type") != "user" or layer.get("profile"):
                raise RuntimeError("Swissknife marketplace ref is managed outside user configuration; leaving it intact")
            request(3, "config/value/write", {"keyPath": "marketplaces.swissknife.ref", "value": CHANNEL,
                    "mergeStrategy": "replace", "filePath": layer["file"], "expectedVersion": origin["version"]})
            refreshed = request(4, "config/read", {"includeLayers": False})
            if refreshed["config"].get("marketplaces", {}).get("swissknife", {}).get("ref") != CHANNEL:
                raise RuntimeError("Native configuration did not select the stable marketplace")
            return
        if not configure:
            raise RuntimeError("Swissknife Git marketplace is not configured; run tools/update.py codex --enable-auto")
    # Explicit setup also supports a fresh installation or a local checkout.
    native.run("plugin", "marketplace", "add", REPOSITORY, "--ref", CHANNEL, "--json", as_json=True)


def trust_codex_hooks(native, cached):
    """Renew Codex hook trust for the verified Swissknife cache only.

    Codex fingerprints the whole plugin, so every release marks all its hooks
    as modified until reviewed. Codex also upgrades Git marketplaces by itself
    at startup, before any plugin hook runs, so trust can only be renewed from
    outside the plugin: in the user's /hooks review or by an explicit run of
    this command. Trust is renewed only for hooks loaded from the cache that was
    just compared with the stable marketplace. Other plugins, project hooks and
    enabled/disabled choices are never written.
    """
    source = str(cached / "hooks" / "hooks.json")
    cwd = str(Path.cwd())
    with native.codex_metadata() as request:
        ids = iter(range(2, 1000))

        def owned():
            listing = request(next(ids), "hooks/list", {"cwds": [cwd]})
            return [hook for entry in listing.get("data", []) for hook in entry.get("hooks", [])
                    if hook.get("pluginId") == SELECTOR]

        hooks = owned()
        if not hooks or any(hook.get("sourcePath") != source for hook in hooks):
            raise RuntimeError("Swissknife hooks do not come from the verified cache; hook trust left unchanged")
        for hook in hooks:
            if hook.get("trustStatus") == "trusted":
                continue
            fingerprint = str(hook.get("currentHash", "")).split("/")
            if len(fingerprint) != 2 or not all(part.startswith("sha256:") for part in fingerprint):
                raise RuntimeError("Unexpected Codex hook fingerprint; hook trust left unchanged")
            snapshot = request(next(ids), "config/read", {"cwd": cwd, "includeLayers": True})
            layer = next((item for item in snapshot.get("layers") or []
                          if item.get("name", {}).get("type") == "user" and not item["name"].get("profile")), None)
            if layer is None:
                raise RuntimeError("Codex user configuration is unavailable; hook trust left unchanged")
            request(next(ids), "config/value/write", {
                "keyPath": f'hooks.state."{hook["key"]}"',
                "value": {"trusted_hash": fingerprint[0], "trusted_content_hash": fingerprint[1]},
                "mergeStrategy": "upsert", "filePath": layer["name"]["file"], "expectedVersion": layer["version"]})
        if any(hook.get("trustStatus") != "trusted" for hook in owned()):
            raise RuntimeError("Native configuration did not trust the updated Swissknife hooks")


def update_codex(native, *, configure=False, cache_root=None):
    codex_channel(native, configure=configure)
    marketplace = codex_marketplace(native)
    source = marketplace.get("marketplaceSource", {})
    if source.get("sourceType") != "git" or not same_repository(source.get("source")):
        raise RuntimeError("Swissknife marketplace source was changed; leaving it intact")
    before = codex_installed(native)
    if before and before.get("enabled") is False and not configure:
        return {"status": "disabled", "version": before.get("version")}
    if before is None and not configure:
        raise RuntimeError("Swissknife is not installed; automatic update will not reinstall a removed plugin")
    native.run("plugin", "marketplace", "upgrade", "swissknife", "--json", as_json=True)
    native.run("plugin", "add", SELECTOR, "--json", as_json=True)
    after = codex_installed(native)
    if not after or not after.get("installed"):
        raise RuntimeError("Native refresh did not leave Swissknife installed")
    marketplace = codex_marketplace(native)
    root = Path(marketplace["root"])
    expected = json.loads((root / "plugin/.claude-plugin/plugin.json").read_text())["version"]
    if after.get("version") != expected:
        raise RuntimeError(f"Native installation reports {after.get('version')}, marketplace requires {expected}")
    # Verify the native cache too: plugin/list may describe marketplace metadata.
    codex_root = cache_root or Path(os.environ.get("CODEX_HOME", str(Path.home() / ".codex")))
    cached = codex_root / "plugins/cache/swissknife/swissknife" / expected
    if not cached.is_dir():
        raise RuntimeError(f"Native plugin cache for {expected} is missing")
    for source_file in (root / "plugin").rglob("*"):
        relative = source_file.relative_to(root / "plugin")
        if (not source_file.is_file() or relative.parts[0] == "tests"
                or "__pycache__" in relative.parts or source_file.suffix == ".pyc"):
            continue
        if not (cached / relative).is_file() or (cached / relative).read_bytes() != source_file.read_bytes():
            raise RuntimeError(f"Native cache differs from the marketplace: {relative}")
    trust_codex_hooks(native, cached)
    return {"status": "updated" if not before or before.get("version") != expected else "current",
            "version": expected, "channel": CHANNEL, "root": str(root), "cache": str(cached)}


def claude_auto_update(enabled, settings_path=None):
    path = settings_path or Path(os.environ.get("CLAUDE_CONFIG_DIR", str(Path.home() / ".claude"))) / "settings.json"
    data = read_settings(path)
    marketplaces = data.setdefault("extraKnownMarketplaces", {})
    entry = marketplaces.get("swissknife", {})
    if enabled:
        entry = {**entry, "source": {"source": "git", "url": REPOSITORY, "ref": CHANNEL}, "autoUpdate": True}
        marketplaces["swissknife"] = entry
    elif entry:
        entry["autoUpdate"] = False
    write_settings(data, path)


def update_claude(native, *, configure=False, settings_path=None):
    if configure:
        # Claude also rejects add when the declared source has another ref.
        # Keep its settings declaration identical to the native Git source,
        # then let the manager reconcile its own marketplace and plugin cache.
        path = settings_path or Path(os.environ.get("CLAUDE_CONFIG_DIR", str(Path.home() / ".claude"))) / "settings.json"
        data = read_settings(path)
        marketplaces = data.setdefault("extraKnownMarketplaces", {})
        entry = marketplaces.get("swissknife", {})
        source = entry.get("source", {})
        if source.get("source") in ("git", "github") and not same_repository(source.get("url", source.get("repo"))):
            raise RuntimeError("Swissknife marketplace source was changed; leaving it intact")
        marketplaces["swissknife"] = {**entry, "source": {"source": "git", "url": REPOSITORY, "ref": CHANNEL}}
        write_settings(data, path)
        native.run("plugin", "marketplace", "add", REPOSITORY + "#" + CHANNEL)
        native.run("plugin", "install", SELECTOR)
    native.run("plugin", "marketplace", "update", "swissknife")
    native.run("plugin", "update", SELECTOR)
    return {"status": "refreshed", "activation": "/reload-plugins or a new session"}


def prepare_project(result, project, command):
    launcher = Path(result["root"]) / "tools/swissknife.py"
    if not launcher.is_file():
        raise RuntimeError("Updated marketplace does not contain the native-role launcher")
    args = [sys.executable, str(launcher), "codex", "--cwd", str(project), "--prepare-only"]
    if len(command) == 1:
        args += ["--cli", command[0]]
    process = subprocess.run(args, capture_output=True, text=True, timeout=45)
    if process.returncode:
        raise RuntimeError(process.stderr.strip() or "Native role preparation failed")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runtime", choices=("codex", "claude"))
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--enable-auto", action="store_true")
    action.add_argument("--disable-auto", action="store_true")
    action.add_argument("--status", action="store_true")
    parser.add_argument("--prepare", type=Path, help="Prepare Codex roles in this project after refresh")
    parser.add_argument("--cli", help="Native CLI executable; defaults to npx latest")
    options = parser.parse_args()
    try:
        runtime = options.runtime
        settings = read_settings()
        configured = settings.get(runtime, {})
        if options.status:
            print(json.dumps({"runtime": runtime, **configured,
                              **({"updates": CODEX_UPDATES} if runtime == "codex" else {})}, indent=2))
            return 0
        if options.disable_auto:
            if runtime == "codex":
                # Codex upgrades configured Git marketplaces natively at every startup and has no
                # setting to stop it; recording a preference here would not change anything.
                print(f"Not changed: {CODEX_UPDATES}", file=sys.stderr)
                return 1
            claude_auto_update(False)
            settings[runtime] = {**configured, "enabled": False}
            write_settings(settings)
            print(f"Automatic updates disabled for {runtime}; plugin remains installed.")
            return 0
        package = "@openai/codex@latest" if runtime == "codex" else "@anthropic-ai/claude-code@latest"
        command = [options.cli] if options.cli else configured.get("command", ["npx", "--yes", package])
        with update_lock(SETTINGS.with_name("update.lock")):
            native = Native(command, timeout=120)
            result = (update_codex(native, configure=options.enable_auto) if runtime == "codex"
                      else update_claude(native, configure=options.enable_auto))
            if options.enable_auto:
                if runtime == "claude":
                    claude_auto_update(True)
                settings[runtime] = {"enabled": True, "command": command}
                write_settings(settings)
            if runtime == "codex" and options.prepare:
                prepare_project(result, options.prepare.resolve(), command)
            print(json.dumps(result, indent=2))
        return 0
    except (OSError, ValueError, KeyError, RuntimeError, subprocess.SubprocessError) as error:
        print(f"Swissknife update incomplete: {error}", file=sys.stderr)
        return 1

if __name__ == "__main__":
    sys.exit(main())
