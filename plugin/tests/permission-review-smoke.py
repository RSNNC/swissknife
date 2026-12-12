#!/usr/bin/env python3
"""Bypass-mode permission prompts are reviewed against the task: allowed, denied with guidance, or denied
when the review fails. Other modes, Codex and the reviewer's own session are left alone. A fake `claude`
on PATH stands in for the reviewer model, so the real subprocess path is exercised without a model call."""
import json
import os
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "plugin" / "scripts" / "permission-review.sh"
HOOKS = json.loads((ROOT / "plugin" / "hooks" / "hooks.json").read_text())["hooks"]

FAKE = r"""#!/usr/bin/env python3
import json, os, sys, time
prompt = sys.stdin.read()
open(os.environ["FAKE_LOG"], "w").write(json.dumps({"argv": sys.argv[1:], "prompt": prompt, "cwd": os.getcwd(),
                                                     "nested": os.environ.get("SWISSKNIFE_PERMISSION_REVIEW")}))
mode = os.environ.get("FAKE_MODE", "allow")
if mode == "sleep": time.sleep(120)
if mode == "garbage": print("not json"); sys.exit(0)
answer = {"allow": '{"decision": "allow", "reason": "serves the task", "safer": ""}',
          "deny": 'Here: {"decision": "deny", "reason": "R could be empty and reach /foto", "safer": "rm -rf \\"${R:?}\\"/foto"}',
          "odd": '{"decision": "maybe"}'}[mode]
print(json.dumps({"result": answer, "is_error": False}))
"""


class PermissionReview(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.TemporaryDirectory()
        base = Path(cls.dir.name)
        cls.bin = base / "bin"; cls.bin.mkdir()
        fake = cls.bin / "claude"; fake.write_text(FAKE); fake.chmod(fake.stat().st_mode | stat.S_IEXEC)
        cls.log = base / "log.json"
        # a session transcript with a subagent transcript next to it, as Claude Code writes them
        session = base / "sess.jsonl"
        session.write_text(json.dumps({"type": "user", "message": {"content": "Coordina le visite"}}) + "\n")
        sub = base / "sess" / "subagents"; sub.mkdir(parents=True)
        (sub / "agent-a1b2.jsonl").write_text("\n".join(json.dumps(e) for e in [
            {"type": "user", "message": {"content": "Visita R29 e R32; rifai le foto in foto/premio"}},
            {"type": "assistant", "message": {"content": [{"type": "text", "text": "Rifaccio le foto del premio"},
                                                          {"type": "image", "source": {"data": "QUFB" * 5000}}]}},
            {"type": "assistant", "message": {"content": [{"type": "tool_use", "name": "Bash", "input": {"command": "ls foto"}}]}},
        ]) + "\n")
        (sub / "agent-a1b2.meta.json").write_text(json.dumps({"agentType": "swissknife:design-visual", "description": "Visite 7: R29, R32"}))
        # early in a session only the metadata exists, not the subagent transcript
        (sub / "agent-c3d4.meta.json").write_text(json.dumps({"agentType": "general-purpose", "description": "Rifai le foto di R12"}))
        cls.payload = {"hook_event_name": "PermissionRequest", "permission_mode": "bypassPermissions", "tool_name": "Bash",
                       "tool_input": {"command": "rm -rf $R/$d/foto/premio"}, "agent_id": "a1b2",
                       "agent_type": "swissknife:design-visual", "transcript_path": str(session), "cwd": str(base)}

    @classmethod
    def tearDownClass(cls):
        cls.dir.cleanup()

    def run_hook(self, payload, mode="allow", runtime="claude", extra=None):
        env = {k: v for k, v in os.environ.items() if k not in ("PLUGIN_ROOT", "CLAUDE_PLUGIN_ROOT", "CODEX_THREAD_ID", "SWISSKNIFE_PERMISSION_REVIEW", "LUMO_CLI")}
        env.update(PATH=f"{self.bin}:{env['PATH']}", FAKE_MODE=mode, FAKE_LOG=str(self.log))
        env.update(extra or {})
        env["CLAUDE_PLUGIN_ROOT"] = str(ROOT / "plugin")
        if runtime == "codex":
            env["PLUGIN_ROOT"] = str(ROOT / "plugin")
        if runtime == "lumo":
            env["LUMO_CLI"] = "1"
        if self.log.exists():
            self.log.unlink()
        done = subprocess.run(["bash", str(SCRIPT)], input=payload if isinstance(payload, str) else json.dumps(payload),
                              text=True, capture_output=True, env=env, timeout=90, check=True)
        return json.loads(done.stdout) if done.stdout.strip() else None

    def decision(self, out):
        self.assertEqual(out["hookSpecificOutput"]["hookEventName"], "PermissionRequest")
        return out["hookSpecificOutput"]["decision"]

    def test_registered_with_room_for_the_review(self):
        entries = [h for e in HOOKS.get("PermissionRequest", []) for h in e["hooks"]]
        self.assertTrue(any("permission-review.sh" in h["command"] and h["timeout"] >= 60 for h in entries))

    def test_action_that_serves_the_task_is_allowed(self):
        self.assertEqual(self.decision(self.run_hook(self.payload, "allow")), {"behavior": "allow"})

    def test_reviewer_sees_the_worker_brief_and_steps_but_no_base64(self):
        self.run_hook(self.payload, "allow")
        sent = json.loads(self.log.read_text())
        self.assertIn("Visita R29 e R32", sent["prompt"])
        self.assertIn("Visite 7: R29, R32", sent["prompt"])
        self.assertIn("Rifaccio le foto del premio", sent["prompt"])
        self.assertIn("rm -rf $R/$d/foto/premio", sent["prompt"])
        self.assertNotIn("QUFB", sent["prompt"])
        self.assertIn("subagent swissknife:design-visual", sent["prompt"])
        self.assertEqual(sent["nested"], "1")
        self.assertEqual(sent["argv"][sent["argv"].index("--tools") + 1], "")
        self.assertEqual(sent["argv"][sent["argv"].index("--model") + 1], "sonnet")
        self.assertEqual(sent["argv"][sent["argv"].index("--setting-sources") + 1], "project")
        self.assertNotEqual(Path(sent["cwd"]).resolve(), Path(self.payload["cwd"]).resolve())

    def test_only_metadata_early_in_the_session_still_gives_the_task(self):
        self.run_hook(dict(self.payload, agent_id="c3d4", agent_type="general-purpose"), "allow")
        sent = json.loads(self.log.read_text())
        self.assertIn("Rifai le foto di R12", sent["prompt"])
        self.assertIn("Coordina le visite", sent["prompt"])

    def test_main_agent_task_comes_from_the_latest_user_requests(self):
        payload = {k: v for k, v in self.payload.items() if k not in ("agent_id", "agent_type")}
        self.run_hook(payload, "allow")
        sent = json.loads(self.log.read_text())
        self.assertIn("Coordina le visite", sent["prompt"])
        self.assertIn("main agent", sent["prompt"])

    def test_denial_carries_the_reason_the_safer_way_and_guidance(self):
        d = self.decision(self.run_hook(self.payload, "deny"))
        self.assertEqual(d["behavior"], "deny"); self.assertFalse(d["interrupt"])
        self.assertIn("R could be empty", d["message"])
        self.assertIn('"${R:?}"/foto', d["message"])
        self.assertIn("coordinator", d["message"])

    def test_main_agent_denial_points_to_the_user(self):
        payload = {k: v for k, v in self.payload.items() if k not in ("agent_id", "agent_type")}
        self.assertIn("ask the user", self.decision(self.run_hook(payload, "deny"))["message"])

    def test_failed_review_denies_instead_of_waiting(self):
        for mode in ("garbage", "odd"):
            d = self.decision(self.run_hook(self.payload, mode))
            self.assertEqual(d["behavior"], "deny", mode)
            self.assertIn("could not review", d["message"])

    def test_missing_reviewer_denies_instead_of_waiting(self):
        # a PATH with python3 and bash but without any `claude`
        senza = Path(self.dir.name) / "senza"; senza.mkdir(exist_ok=True)
        for tool in ("python3", "bash", "env", "dirname"):
            link = senza / tool
            if not link.exists():
                link.symlink_to(subprocess.run(["which", tool], text=True, capture_output=True).stdout.strip())
        d = self.decision(self.run_hook(self.payload, extra={"PATH": str(senza)}))
        self.assertEqual(d["behavior"], "deny")

    def test_other_permission_modes_stay_with_the_user(self):
        for mode in ("default", "acceptEdits", "plan", "auto", None):
            self.assertIsNone(self.run_hook(dict(self.payload, permission_mode=mode)), mode)
            self.assertFalse(self.log.exists(), "no review outside bypass mode")

    def test_codex_and_the_reviewer_session_are_untouched(self):
        self.assertIsNone(self.run_hook(self.payload, runtime="codex"))
        self.assertIsNone(self.run_hook(self.payload, runtime="lumo"))
        self.assertFalse(self.log.exists())
        self.assertIsNone(self.run_hook(self.payload, extra={"SWISSKNIFE_PERMISSION_REVIEW": "1"}))

    def test_malformed_input_is_silent(self):
        self.assertIsNone(self.run_hook("not json"))
        self.assertIsNone(self.run_hook(dict(self.payload, hook_event_name="PreToolUse")))


if __name__ == "__main__":
    unittest.main()
