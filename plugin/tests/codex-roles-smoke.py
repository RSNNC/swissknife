#!/usr/bin/env python3
"""The plugin's SessionStart hook in Codex: roles for whoever runs `codex` directly, on the newest models."""
import json
import os
import subprocess
import sys
import tempfile
import tomllib
import unittest
from pathlib import Path
from unittest.mock import patch

PLUGIN = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PLUGIN / "scripts"))
from codex_roles import MARKER
from research_policy import handle

ROLES = {f"swissknife_{name}" for name in ("research", "design_visual", "design_direction", "design_judge",
                                           "design_build", "design_review", "writer", "editor")}


class CodexRoles(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory(prefix="codex roles ")
        self.addCleanup(directory.cleanup)
        self.home = Path(directory.name) / "home"
        self.project = Path(directory.name) / "project"
        self.agents = self.home / "agents"
        self.home.mkdir()
        self.project.mkdir()
        self.catalog("6-luna", "6.1-terra", "6.1-sol", "6-astra")

    def catalog(self, *versions, hidden=()):
        (self.home / "models_cache.json").write_text(json.dumps({"models": [
            {"slug": f"gpt-{version}", "visibility": "hide" if version in hidden else "list",
             "default_reasoning_level": "medium", "supported_reasoning_levels": [{"effort": "medium"}]}
            for version in (*versions, *hidden)]}))

    def start(self, plugin=True, path=None, **payload):
        env = {key: value for key, value in os.environ.items()
               if not key.startswith(("CODEX_", "CLAUDE_", "PLUGIN_", "LUMO_"))}
        env["CODEX_HOME"] = str(self.home)
        if plugin:
            env["PLUGIN_ROOT"] = env["CLAUDE_PLUGIN_ROOT"] = str(PLUGIN)
        if path:
            env["PATH"] = path
        result = subprocess.run([sys.executable, str(PLUGIN / "scripts/research_policy.py"), "--runtime", "codex",
                                 "--event", "session"], input=json.dumps({"cwd": str(self.project), **payload}),
                                env=env, text=True, capture_output=True, timeout=15)
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout) if result.stdout else None

    def model(self, name, folder=None):
        return tomllib.loads(((folder or self.agents) / f"{name}.toml").read_text()).get("model")

    def test_first_session_installs_every_role_and_says_when_they_work(self):
        result = self.start()
        self.assertEqual({path.stem for path in self.agents.iterdir()}, ROLES)
        for name in ROLES:
            role = tomllib.loads((self.agents / f"{name}.toml").read_text())
            self.assertEqual(role["name"], name)
            self.assertTrue(role["description"] and role["developer_instructions"])
        self.assertEqual(self.model("swissknife_research"), "gpt-6-luna")
        self.assertIsNone(self.model("swissknife_writer"))
        self.assertIn("new session", result["systemMessage"])
        text = result["hookSpecificOutput"]["additionalContext"]
        self.assertIn("[swissknife routing]", text)
        self.assertIn("cannot spawn them yet", text)

    def test_a_new_model_is_adopted_silently_and_an_unchanged_catalog_writes_nothing(self):
        self.start()
        before = {path: path.stat().st_mtime_ns for path in self.agents.iterdir()}
        self.assertNotIn("systemMessage", self.start())
        self.assertEqual(before, {path: path.stat().st_mtime_ns for path in self.agents.iterdir()})
        self.catalog("6-luna", "6.1-terra", "6.1-sol", "6.2-sol", "6.3-astra", "6-astra", hidden=("7-sol",))
        self.assertNotIn("systemMessage", self.start())
        self.assertEqual(self.model("swissknife_design_build"), "gpt-6.2-sol")
        self.assertEqual(self.model("swissknife_design_judge"), "gpt-6.3-astra")

    def test_a_missing_family_is_reported_and_never_replaced(self):
        self.start()
        self.catalog("6.1-terra", "6.1-sol")
        result = self.start()
        self.assertFalse((self.agents / "swissknife_research.toml").exists())
        self.assertFalse((self.agents / "swissknife_design_judge.toml").exists())
        self.assertIn("swissknife_research (latest-luna", result["systemMessage"])

    def test_what_belongs_to_the_user_is_left_alone(self):
        self.agents.mkdir()
        mine = 'name = "swissknife_research"\nmodel = "mine"\n'
        (self.agents / "swissknife_research.toml").write_text(mine)
        (self.agents / "other.toml").write_text(mine)
        config = '[agents.swissknife_design_build]\nconfig_file = "mine.toml"\n'
        (self.home / "config.toml").write_text(config)
        self.start()
        self.assertEqual((self.agents / "swissknife_research.toml").read_text(), mine)
        self.assertEqual((self.agents / "other.toml").read_text(), mine)
        self.assertEqual((self.home / "config.toml").read_text(), config)
        self.assertFalse((self.agents / "swissknife_design_build.toml").exists())
        self.assertTrue((self.agents / "swissknife_design_visual.toml").exists())

    def test_copies_the_launcher_left_in_a_project_follow_too(self):
        folder = self.project / ".codex" / "agents"
        folder.mkdir(parents=True)
        (folder / "swissknife_design_build.toml").write_text(MARKER + '\nmodel = "gpt-5-sol"\n')
        foreign = 'name = "swissknife_design_visual"\nmodel = "mine"\n'
        (folder / "swissknife_design_visual.toml").write_text(foreign)
        inside = self.project / "src"
        inside.mkdir()
        self.start(cwd=str(inside))
        self.assertEqual(self.model("swissknife_design_build", folder), "gpt-6.1-sol")
        self.assertEqual((folder / "swissknife_design_visual.toml").read_text(), foreign)
        self.assertEqual(len(list(folder.iterdir())), 2)

    def test_without_a_catalog_the_roles_stay_and_the_rules_still_arrive(self):
        self.start()
        before = {path.name: path.read_text() for path in self.agents.iterdir()}
        for broken in ("not json", '{"models": []}', '{"models": [{}]}', None):
            cache = self.home / "models_cache.json"
            cache.write_text(broken) if broken is not None else cache.unlink()
            result = self.start(path=str(self.project))  # no codex on this PATH
            self.assertIn("could not read", result["systemMessage"])
            self.assertIn("[swissknife routing]", result["hookSpecificOutput"]["additionalContext"])
            self.assertEqual(before, {path.name: path.read_text() for path in self.agents.iterdir()})

    def test_workers_and_calls_outside_the_plugin_write_nothing(self):
        self.start(plugin=False)
        self.start(agent_type="swissknife_research")
        self.assertFalse(self.agents.exists())

    def spawn(self, runtime, role, session, env=None, **args):
        key = "agent_type" if runtime == "codex" else "subagent_type"
        payload = {"tool_name": "spawn_agent" if runtime == "codex" else "Agent",
                   "tool_input": {key: role, "message": "Work", **args}}
        if session:
            payload["model"] = session
        with patch.dict(os.environ, {"CODEX_HOME": str(self.home), **(env or {})}, clear=True):
            result = handle(payload, runtime, "tool")
        if result is None:
            return None
        updated = result["hookSpecificOutput"]["updatedInput"]
        self.assertEqual({**updated, "model": None}, {**payload["tool_input"], "model": None})
        self.assertEqual("permissionDecision" in result["hookSpecificOutput"], runtime == "codex")
        return updated["model"]

    def test_writer_and_editor_use_the_newest_version_of_the_session_family(self):
        self.catalog("6-luna", "6.1-sol", "6.2-sol", "6-astra", "6.3-astra")
        for role in ("writer", "editor"):
            codex, claude = f"swissknife_{role}", f"swissknife:{role}"
            self.assertEqual(self.spawn("codex", codex, "gpt-6.1-sol"), "gpt-6.2-sol")
            self.assertEqual(self.spawn("codex", codex, "gpt-6-astra", model="gpt-6-astra"), "gpt-6.3-astra")
            self.assertIsNone(self.spawn("codex", codex, "gpt-6.2-sol", model="gpt-6.2-sol"))
            for session in (None, "some-provider-model"):
                self.assertIsNone(self.spawn("codex", codex, session))
                self.assertIsNone(self.spawn("claude", claude, session))
        self.assertIsNone(self.spawn("codex", "someone_else", "gpt-6.1-sol"))
        self.assertIsNone(self.spawn("claude", "other:writer", "claude-opus-5-5"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
