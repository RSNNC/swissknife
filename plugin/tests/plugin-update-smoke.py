#!/usr/bin/env python3
"""Native update behavior without touching a real installation or network."""
import contextlib
import io
import json
import shutil
import sys
import tempfile
import unittest
from contextlib import contextmanager, redirect_stdout
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "plugin/scripts"))
import plugin_update as update


class FakeNative:
    def __init__(self, root, installed=True, enabled=True, source="git", corrupt=False, ref="stable"):
        self.root, self.installed, self.enabled, self.source, self.corrupt = root, installed, enabled, source, corrupt
        self.ref = ref
        self.repository = update.REPOSITORY
        self.origin = {"name": {"type": "user", "file": str(root / "config.toml")}, "version": "snapshot"}
        self.write_failure = False
        self.trust_ignored = False
        self.calls = []
        self.version = "0.41.0"
        self.cache_root = root / "native-cache"
        source_file = root / "plugin/.claude-plugin/plugin.json"
        source_file.parent.mkdir(parents=True)
        source_file.write_text(json.dumps({"version": "0.42.0"}))
        cached = str(self.cache_root / "plugins/cache/swissknife/swissknife/0.42.0/hooks/hooks.json")
        # A release changes the plugin fingerprint: owned hooks become modified
        # or, when new, untrusted. Foreign and project hooks must stay untouched.
        self.hooks = [
            {"key": f"{update.SELECTOR}:hooks/hooks.json:session_start:1:0", "pluginId": update.SELECTOR,
             "sourcePath": cached, "currentHash": "sha256:updater/sha256:release", "trustStatus": "untrusted"},
            {"key": f"{update.SELECTOR}:hooks/hooks.json:stop:0:0", "pluginId": update.SELECTOR,
             "sourcePath": cached, "currentHash": "sha256:stop/sha256:release", "trustStatus": "modified"},
            {"key": "other@market:hooks/hooks.json:stop:0:0", "pluginId": "other@market",
             "sourcePath": "/other/hooks.json", "currentHash": "sha256:a/sha256:b", "trustStatus": "modified"},
            {"key": "/project/.codex/hooks.json:stop:0:0", "pluginId": None,
             "sourcePath": "/project/.codex/hooks.json", "currentHash": "sha256:c", "trustStatus": "modified"},
        ]

    @contextmanager
    def codex_metadata(self):
        def request(request_id, method, params):
            self.calls.append((method, params))
            if method == "config/read":
                return {"config": {"marketplaces": {"swissknife": {"source_type": self.source,
                        "source": self.repository, "ref": self.ref}}},
                        "origins": {"marketplaces.swissknife.ref": self.origin},
                        "layers": [{"name": {"type": "user", "file": str(self.root / "config.toml"), "profile": None},
                                    "version": "snapshot"}]}
            if method == "hooks/list":
                return {"data": [{"cwd": params["cwds"][0], "hooks": [dict(hook) for hook in self.hooks]}]}
            if method == "config/value/write":
                if self.write_failure:
                    raise RuntimeError("Native configuration changed concurrently")
                if params["keyPath"].startswith('hooks.state."'):
                    key = params["keyPath"][len('hooks.state."'):-1]
                    hook = next(hook for hook in self.hooks if hook["key"] == key)
                    value = params["value"]
                    if not self.trust_ignored and hook["currentHash"] == (
                            value["trusted_hash"] + "/" + value["trusted_content_hash"]):
                        hook["trustStatus"] = "trusted"
                    return {}
                self.ref = params["value"]
                return {}
            raise AssertionError(method)
        yield request

    def run(self, *args, **kwargs):
        self.calls.append(args)
        if args[:3] == ("plugin", "marketplace", "add"):
            if self.source == "git" and self.ref != update.CHANNEL:
                raise RuntimeError("marketplace 'swissknife' is already added from a different source")
            self.source, self.ref = "git", update.CHANNEL
        if args[:3] == ("plugin", "marketplace", "list"):
            return {"marketplaces": [{"name": "swissknife", "root": str(self.root),
                    "marketplaceSource": {"sourceType": self.source, "source": update.REPOSITORY if self.source == "git" else "/user/local"}}]}
        if args[:2] == ("plugin", "list"):
            entries = [{"pluginId": update.SELECTOR, "version": self.version, "installed": True,
                        "enabled": self.enabled}] if self.installed else []
            return {"installed": entries}
        if args[:2] == ("plugin", "add"):
            self.installed = True
            self.version = "0.42.0"
            cached = self.cache_root / "plugins/cache/swissknife/swissknife/0.42.0"
            shutil.copytree(self.root / "plugin", cached, dirs_exist_ok=True)
            if self.corrupt:
                (cached / ".claude-plugin/plugin.json").write_text("{}")
        return {}


class Updates(unittest.TestCase):
    def test_native_update_verifies_version_and_cache_contents(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory))
            result = update.update_codex(native, cache_root=native.cache_root)
            self.assertEqual(result["status"], "updated")
            self.assertEqual(result["version"], "0.42.0")
            self.assertIn(("plugin", "marketplace", "upgrade", "swissknife", "--json"), native.calls)
            self.assertIn(("plugin", "add", update.SELECTOR, "--json"), native.calls)

    def test_codex_update_renews_trust_only_for_verified_plugin_hooks(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory))
            update.update_codex(native, cache_root=native.cache_root)
            writes = [call[1] for call in native.calls if call[0] == "config/value/write"]
            self.assertEqual(writes, [
                {"keyPath": f'hooks.state."{update.SELECTOR}:hooks/hooks.json:session_start:1:0"',
                 "value": {"trusted_hash": "sha256:updater", "trusted_content_hash": "sha256:release"},
                 "mergeStrategy": "upsert", "filePath": str(native.root / "config.toml"), "expectedVersion": "snapshot"},
                {"keyPath": f'hooks.state."{update.SELECTOR}:hooks/hooks.json:stop:0:0"',
                 "value": {"trusted_hash": "sha256:stop", "trusted_content_hash": "sha256:release"},
                 "mergeStrategy": "upsert", "filePath": str(native.root / "config.toml"), "expectedVersion": "snapshot"}])
            status = {hook["key"]: hook["trustStatus"] for hook in native.hooks}
            self.assertEqual(status["other@market:hooks/hooks.json:stop:0:0"], "modified")
            self.assertEqual(status["/project/.codex/hooks.json:stop:0:0"], "modified")
            native.calls.clear()
            self.assertEqual(update.update_codex(native, cache_root=native.cache_root)["status"], "current")
            self.assertFalse(any(call[0] == "config/value/write" for call in native.calls))

    def test_codex_trust_refuses_hooks_outside_the_verified_cache(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory))
            native.hooks[1]["sourcePath"] = "/elsewhere/hooks.json"
            with self.assertRaisesRegex(RuntimeError, "verified cache"):
                update.update_codex(native, cache_root=native.cache_root)
            self.assertFalse(any(call[0] == "config/value/write" for call in native.calls))

    def test_codex_trust_that_does_not_take_effect_is_reported(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory))
            native.trust_ignored = True
            with self.assertRaisesRegex(RuntimeError, "did not trust"):
                update.update_codex(native, cache_root=native.cache_root)

    def test_corrupt_native_cache_is_not_reported_as_updated(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory), corrupt=True)
            with self.assertRaisesRegex(RuntimeError, "cache differs"):
                update.update_codex(native, cache_root=native.cache_root)
            self.assertFalse(any(call[0] == "hooks/list" for call in native.calls))

    def test_disabled_removed_or_reconfigured_plugins_are_not_reenabled(self):
        for mode in ("disabled", "removed", "local"):
            with tempfile.TemporaryDirectory() as directory:
                native = FakeNative(Path(directory), installed=mode != "removed", enabled=mode != "disabled",
                                    source="local" if mode == "local" else "git")
                if mode == "disabled":
                    self.assertEqual(update.update_codex(native)["status"], "disabled")
                else:
                    with self.assertRaises(RuntimeError):
                        update.update_codex(native)
                self.assertFalse(any(args[:2] == ("plugin", "add") for args in native.calls))
                self.assertFalse(any(args[:3] == ("plugin", "marketplace", "upgrade") for args in native.calls))

    def test_claude_native_auto_update_preserves_unrelated_settings(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "settings.json"
            original = {"model": "user-model", "permissions": {"deny": ["Bash(rm *)"]},
                        "extraKnownMarketplaces": {"foreign": {"autoUpdate": False}}}
            path.write_text(json.dumps(original))
            update.claude_auto_update(True, path)
            data = json.loads(path.read_text())
            self.assertEqual(data["model"], original["model"])
            self.assertEqual(data["permissions"], original["permissions"])
            self.assertEqual(data["extraKnownMarketplaces"]["foreign"], {"autoUpdate": False})
            self.assertTrue(data["extraKnownMarketplaces"]["swissknife"]["autoUpdate"])
            self.assertEqual(data["extraKnownMarketplaces"]["swissknife"]["source"]["ref"], "stable")
            self.assertEqual(data["extraKnownMarketplaces"]["swissknife"]["source"]["source"], "git")
            update.claude_auto_update(False, path)
            self.assertFalse(json.loads(path.read_text())["extraKnownMarketplaces"]["swissknife"]["autoUpdate"])

    def test_claude_refresh_updates_catalog_and_plugin_separately(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory))
            update.update_claude(native)
            self.assertEqual(native.calls, [("plugin", "marketplace", "update", "swissknife"),
                                            ("plugin", "update", update.SELECTOR)])

    def test_installation_selects_the_released_channel_in_each_native_host(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory), source="local")
            update.update_codex(native, configure=True, cache_root=native.cache_root)
            self.assertIn(("plugin", "marketplace", "add", update.REPOSITORY, "--ref", "stable", "--json"), native.calls)
            native.calls.clear()
            update.update_claude(native, configure=True, settings_path=Path(directory) / "claude-settings.json")
            self.assertEqual(native.calls[0], ("plugin", "marketplace", "add", update.REPOSITORY + "#stable"))

    def test_claude_reconciles_declared_source_before_native_migration(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "settings.json"
            original = {"model": "user-model", "enabledPlugins": {"foreign@other": True, update.SELECTOR: True},
                        "extraKnownMarketplaces": {"swissknife": {"source": {"source": "github",
                            "repo": "RSNNC/swissknife", "ref": "main"}, "autoUpdate": False}}}
            path.write_text(json.dumps(original))
            native = FakeNative(Path(directory))
            run = native.run
            def require_declared_source(*args, **kwargs):
                if args[:3] == ("plugin", "marketplace", "add"):
                    declared = json.loads(path.read_text())["extraKnownMarketplaces"]["swissknife"]["source"]
                    if declared != {"source": "git", "url": update.REPOSITORY, "ref": "stable"}:
                        raise RuntimeError("marketplace source doesn't match extraKnownMarketplaces")
                return run(*args, **kwargs)
            with patch.object(native, "run", side_effect=require_declared_source):
                update.update_claude(native, configure=True, settings_path=path)
            data = json.loads(path.read_text())
            self.assertEqual(data["model"], original["model"])
            self.assertEqual(data["enabledPlugins"], original["enabledPlugins"])
            self.assertFalse(data["extraKnownMarketplaces"]["swissknife"]["autoUpdate"])
            self.assertIn(("plugin", "update", update.SELECTOR), native.calls)

    def test_existing_git_channel_migrates_without_removing_marketplace_or_plugin(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory), ref="main")
            update.update_codex(native, configure=True, cache_root=native.cache_root)
            self.assertEqual(native.ref, "stable")
            writes = [call[1] for call in native.calls if call[0] == "config/value/write"
                      and call[1]["keyPath"].startswith("marketplaces.")]
            self.assertEqual(writes, [{"keyPath": "marketplaces.swissknife.ref", "value": "stable",
                "mergeStrategy": "replace", "filePath": str(native.root / "config.toml"), "expectedVersion": "snapshot"}])
            self.assertFalse(any(args[:3] in (("plugin", "marketplace", "add"), ("plugin", "marketplace", "remove"))
                                 for args in native.calls))
            native.calls.clear()
            update.update_codex(native, configure=True, cache_root=native.cache_root)
            self.assertFalse(any(args[0] == "config/value/write" for args in native.calls))

    def test_refresh_does_not_follow_an_unreleased_channel(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory), ref="main")
            with self.assertRaisesRegex(RuntimeError, "does not follow stable"):
                update.update_codex(native, cache_root=native.cache_root)
            self.assertEqual(native.ref, "main")
            self.assertEqual(native.version, "0.41.0")

    def test_native_migration_preserves_foreign_managed_and_concurrently_changed_configuration(self):
        for mode in ("foreign", "managed", "concurrent"):
            with tempfile.TemporaryDirectory() as directory:
                native = FakeNative(Path(directory), ref="main")
                if mode == "foreign":
                    native.repository = "https://example.com/user/fork.git"
                elif mode == "managed":
                    native.origin["name"]["type"] = "system"
                else:
                    native.write_failure = True
                with self.assertRaises(RuntimeError):
                    update.update_codex(native, configure=True, cache_root=native.cache_root)
                self.assertEqual(native.ref, "main")
                self.assertTrue(native.installed)
                self.assertFalse(any(args[0] == "plugin" for args in native.calls))

    def test_no_startup_updater_and_every_hook_is_named(self):
        # Codex upgrades Git marketplaces itself before plugin hooks run, so a plugin updater
        # hook could never renew trust; names identify Swissknife in /hooks and while running.
        hooks = json.loads((ROOT / "plugin/hooks/hooks.json").read_text())["hooks"]
        handlers = [h for groups in hooks.values() for group in groups for h in group["hooks"]]
        self.assertFalse(any("plugin-update" in h["command"] for h in handlers))
        self.assertFalse((ROOT / "plugin/scripts/plugin-update.sh").exists())
        names = [h.get("statusMessage", "") for h in handlers]
        self.assertTrue(all(name.startswith("Swissknife: ") for name in names), names)
        self.assertEqual(len(set(names)), len(names))

    def run_main(self, *argv, settings_data=None):
        with tempfile.TemporaryDirectory() as directory:
            settings = Path(directory) / "updates.json"
            if settings_data is not None:
                settings.write_text(json.dumps(settings_data))
            before = settings.read_text() if settings.exists() else None
            with patch.object(update, "SETTINGS", settings), patch.object(sys, "argv", ["update", *argv]), \
                 redirect_stdout(io.StringIO()) as output, patch.object(sys, "stderr", io.StringIO()) as error:
                code = update.main()
            after = settings.read_text() if settings.exists() else None
            return code, output.getvalue(), error.getvalue(), before == after

    def test_codex_disable_is_refused_because_codex_updates_natively(self):
        code, _, error, unchanged = self.run_main("codex", "--disable-auto", settings_data={"codex": {"enabled": True}})
        self.assertEqual(code, 1)
        self.assertIn("/hooks", error)
        self.assertTrue(unchanged)

    def test_codex_status_explains_native_updates(self):
        code, output, _, _ = self.run_main("codex", "--status", settings_data={"codex": {"enabled": True}})
        self.assertEqual(code, 0)
        self.assertIn("every session start", json.loads(output)["updates"])

    def test_failed_refresh_is_reported_as_incomplete(self):
        with patch.object(update, "update_codex", side_effect=RuntimeError("offline")), \
             patch.object(update, "update_lock", lambda path: contextlib.nullcontext()):
            code, _, error, _ = self.run_main("codex", settings_data={"codex": {"enabled": True}})
        self.assertEqual(code, 1)
        self.assertIn("incomplete", error)
        self.assertIn("offline", error)

if __name__ == "__main__":
    unittest.main(verbosity=2)
