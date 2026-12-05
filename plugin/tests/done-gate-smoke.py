#!/usr/bin/env python3
"""Acceptance regressions: native outputs, shell changes, retries and timeouts."""
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "plugin/scripts/done_gate.py"
spec = importlib.util.spec_from_file_location("done_gate", SCRIPT)
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)


class DoneGate(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory(prefix="gate project with spaces ")
        self.addCleanup(self.directory.cleanup)
        self.cwd = Path(self.directory.name)
        self.config = self.cwd / ".swissknife/check.cmd"

    def declare(self, command):
        self.config.parent.mkdir(exist_ok=True)
        self.config.write_text(command, encoding="utf-8")

    def hook(self, runtime="claude", **fields):
        environment = dict(os.environ)
        environment.pop("SWISSKNIFE_DONE_GATE_DISABLE", None)
        result = subprocess.run([sys.executable, str(SCRIPT), "--runtime", runtime],
                                input=json.dumps({"cwd": str(self.cwd), **fields}),
                                text=True, capture_output=True, env=environment,
                                timeout=10, check=True)
        return json.loads(result.stdout) if result.stdout.strip() else None

    def test_undeclared_check_is_silent(self):
        self.assertIsNone(self.hook())

    def test_check_declared_under_the_former_name_still_runs(self):
        former = self.cwd / ".vibe-next/check.cmd"
        former.parent.mkdir()
        former.write_text("exit 4", encoding="utf-8")
        result = self.hook()
        self.assertEqual(result["decision"], "block")
        self.assertIn("failed: exit 4", result["reason"])

    def test_shell_edits_and_missing_transcript_do_not_bypass_check(self):
        subprocess.run(["bash", "-c", 'echo broken > "source file.txt"'],
                       cwd=self.cwd, check=True)
        self.declare('grep -q fixed "source file.txt"')
        result = self.hook()
        self.assertEqual(result["decision"], "block")
        self.assertIn("failed: exit 1", result["reason"])

    def test_failed_retry_ends_with_visible_unresolved_result_on_both_runtimes(self):
        self.declare("echo FAILURE_EVIDENCE; exit 3")
        for runtime in ("claude", "codex"):
            first = self.hook(runtime)
            self.assertEqual(first["decision"], "block")
            self.assertIn("FAILURE_EVIDENCE", first["reason"])
            retry = self.hook(runtime, stop_hook_active=True)
            self.assertFalse(retry["continue"])
            self.assertNotIn("decision", retry)
            self.assertIn("unresolved", retry["stopReason"])
            self.assertEqual(retry["systemMessage"], retry["stopReason"])

    def test_repaired_check_passes_without_a_continuation(self):
        self.declare('grep -q fixed "source file.txt"')
        (self.cwd / "source file.txt").write_text("broken")
        self.assertEqual(self.hook()["decision"], "block")
        (self.cwd / "source file.txt").write_text("fixed")
        result = self.hook(stop_hook_active=True)
        self.assertIn("passed", result["systemMessage"])
        self.assertNotIn("decision", result)
        self.assertNotIn("hookSpecificOutput", result)

    def test_multiline_and_pipeline_failures_cannot_be_masked_by_last_success(self):
        for command in ("false\necho SHOULD_NOT_PASS", "false | cat\necho SHOULD_NOT_PASS"):
            self.declare(command)
            result = self.hook()
            self.assertEqual(result["decision"], "block")
            self.assertNotIn("SHOULD_NOT_PASS", result["reason"])

    def test_legacy_command_and_new_config_precedence(self):
        legacy = self.cwd / ".claude/done-gate.cmd"
        legacy.parent.mkdir()
        legacy.write_text("# legacy\nexit 4\nexit 0\n")
        self.assertIn("exit 4", self.hook()["reason"])
        self.declare("true")
        self.assertIn("passed", self.hook()["systemMessage"])

    def test_missing_command_and_empty_config_are_not_success(self):
        self.declare("missing_check_command_928372")
        self.assertIn("command unavailable", self.hook()["reason"])
        self.assertFalse(self.hook(stop_hook_active=True)["continue"])
        self.declare("# no command\n")
        result = self.hook()
        self.assertFalse(result["continue"])
        self.assertIn("not executed", result["systemMessage"])

    def test_timeout_kills_background_children_and_reports_incomplete(self):
        self.declare("(sleep .3; touch escaped) & wait")
        result = gate.handle({"cwd": str(self.cwd)}, timeout=.05)
        self.assertIn("not completed", result["reason"])
        time.sleep(.4)
        self.assertFalse((self.cwd / "escaped").exists())

    def test_workers_and_explicit_disable_are_silent(self):
        self.declare("false")
        self.assertIsNone(self.hook(agent_type="swissknife_research"))
        with patch.dict(os.environ, {"SWISSKNIFE_DONE_GATE_DISABLE": "1"}):
            self.assertIsNone(gate.handle({"cwd": str(self.cwd)}))


if __name__ == "__main__":
    unittest.main(verbosity=2)
