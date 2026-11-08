#!/usr/bin/env python3
"""Native update behavior without touching a real installation or network."""
import io
import json
import shutil
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "plugin/scripts"))
import plugin_update as update


class FakeNative:
    def __init__(self, root, installed=True, enabled=True, source="git", corrupt=False):
        self.root, self.installed, self.enabled, self.source, self.corrupt = root, installed, enabled, source, corrupt
        self.calls = []
        self.version = "0.41.0"
        self.cache_root = root / "native-cache"
        source_file = root / "plugin/.claude-plugin/plugin.json"
        source_file.parent.mkdir(parents=True)
        source_file.write_text(json.dumps({"version": "0.42.0"}))

    def run(self, *args, **kwargs):
        self.calls.append(args)
        if args[:3] == ("plugin", "marketplace", "list"):
            return {"marketplaces": [{"name": "vibe-next", "root": str(self.root),
                    "marketplaceSource": {"sourceType": self.source, "source": update.REPOSITORY if self.source == "git" else "/user/local"}}]}
        if args[:2] == ("plugin", "list"):
            entries = [{"pluginId": update.SELECTOR, "version": self.version, "installed": True,
                        "enabled": self.enabled}] if self.installed else []
            return {"installed": entries}
        if args[:2] == ("plugin", "add"):
            self.installed = True
            self.version = "0.42.0"
            cached = self.cache_root / "plugins/cache/vibe-next/vibe-next/0.42.0"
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
            self.assertIn(("plugin", "marketplace", "upgrade", "vibe-next", "--json"), native.calls)
            self.assertIn(("plugin", "add", update.SELECTOR, "--json"), native.calls)

    def test_corrupt_native_cache_is_not_reported_as_updated(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory), corrupt=True)
            with self.assertRaisesRegex(RuntimeError, "cache differs"):
                update.update_codex(native, cache_root=native.cache_root)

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
            self.assertTrue(data["extraKnownMarketplaces"]["vibe-next"]["autoUpdate"])
            self.assertEqual(data["extraKnownMarketplaces"]["vibe-next"]["source"]["ref"], "stable")
            update.claude_auto_update(False, path)
            self.assertFalse(json.loads(path.read_text())["extraKnownMarketplaces"]["vibe-next"]["autoUpdate"])

    def test_claude_refresh_updates_catalog_and_plugin_separately(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory))
            update.update_claude(native)
            self.assertEqual(native.calls, [("plugin", "marketplace", "update", "vibe-next"),
                                            ("plugin", "update", update.SELECTOR)])

    def test_installation_selects_the_released_channel_in_each_native_host(self):
        with tempfile.TemporaryDirectory() as directory:
            native = FakeNative(Path(directory))
            update.update_codex(native, configure=True, cache_root=native.cache_root)
            self.assertEqual(native.calls[0], ("plugin", "marketplace", "add", update.REPOSITORY, "--ref", "stable", "--json"))
            native.calls.clear()
            update.update_claude(native, configure=True)
            self.assertEqual(native.calls[0], ("plugin", "marketplace", "add", update.REPOSITORY + "#stable"))

    def test_startup_is_opt_in_and_does_not_run_for_workers_or_claude(self):
        for runtime, payload, enabled in (("codex", {}, False),
                                          ("codex", {"agent_type": "vibe_design_visual"}, True),
                                          ("claude", {}, True)):
            with tempfile.TemporaryDirectory() as directory:
                settings = Path(directory) / "updates.json"
                settings.write_text(json.dumps({runtime: {"enabled": enabled}}))
                with patch.object(update, "SETTINGS", settings), patch.object(sys, "argv", ["update", runtime, "--startup"]), \
                     patch.object(sys, "stdin", io.StringIO(json.dumps(payload))), patch.object(update, "Native") as native, \
                     redirect_stdout(io.StringIO()) as output:
                    self.assertEqual(update.main(), 0)
                    native.assert_not_called()
                    self.assertEqual(output.getvalue(), "")

    def test_startup_failure_is_visible_and_does_not_abort_session(self):
        with tempfile.TemporaryDirectory() as directory:
            settings = Path(directory) / "updates.json"
            settings.write_text(json.dumps({"codex": {"enabled": True}}))
            with patch.object(update, "SETTINGS", settings), patch.object(sys, "argv", ["update", "codex", "--startup"]), \
                 patch.object(sys, "stdin", io.StringIO("{}")), patch.object(update, "update_codex", side_effect=RuntimeError("offline")), \
                 redirect_stdout(io.StringIO()) as output:
                self.assertEqual(update.main(), 0)
                context = json.loads(output.getvalue())["hookSpecificOutput"]["additionalContext"]
                self.assertIn("incomplete", context)
                self.assertIn("offline", context)


if __name__ == "__main__":
    unittest.main(verbosity=2)
