#!/usr/bin/env python3
"""Run the shipped plugin commands in both hosts, without starting a model."""
import json
import os
import shlex
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

PLUGIN = Path(__file__).resolve().parents[1]
# The Codex SessionStart hook writes the user's roles: never in the real home during tests.
CODEX_HOME = tempfile.TemporaryDirectory(prefix="codex home ")
(Path(CODEX_HOME.name) / "models_cache.json").write_text(json.dumps({"models": [
    {"slug": f"gpt-6-{family}", "visibility": "list", "default_reasoning_level": "medium",
     "supported_reasoning_levels": [{"effort": "medium"}]} for family in ("luna", "terra", "sol", "astra")]}))
HOOKS = json.loads((PLUGIN / "hooks/hooks.json").read_text())["hooks"]


def environment(runtime=None):
    env = {key: value for key, value in os.environ.items()
           if not key.startswith(("CODEX_", "CLAUDE_", "ANTHROPIC_", "PLUGIN_"))}
    env.pop("SWISSKNIFE_DONE_GATE_DISABLE", None)
    if runtime:
        env["CLAUDE_PLUGIN_ROOT"] = str(PLUGIN)
    if runtime == "codex":
        # Codex provides both its native variable and the compatibility alias.
        env["PLUGIN_ROOT"] = str(PLUGIN)
        env["CODEX_HOME"] = CODEX_HOME.name
    return env


def run_hook(event, payload, env):
    command = HOOKS[event][0]["hooks"][0]["command"]
    # Resolve the manifest placeholder even in the unknown-host regression.
    command = command.replace("${CLAUDE_PLUGIN_ROOT}", str(PLUGIN))
    return subprocess.run(shlex.split(command), input=json.dumps(payload),
                          text=True, capture_output=True, env=env, timeout=10)


def context(result):
    if result.returncode:
        raise AssertionError(result.stderr)
    return json.loads(result.stdout)["hookSpecificOutput"]["additionalContext"]


class PortableHooks(unittest.TestCase):
    def test_same_manifest_routes_session_and_prompt_to_each_hosts_researcher(self):
        for runtime, role, family, other in (
            ("claude", "swissknife:research", "Haiku", "Luna"),
            ("codex", "swissknife_research", "Luna", "Haiku"),
        ):
            for event, payload in (("SessionStart", {}),
                                   ("UserPromptSubmit", {"prompt": "Fai una ricerca sul web"})):
                with self.subTest(runtime=runtime, event=event):
                    message = context(run_hook(event, payload, environment(runtime)))
                    self.assertIn(role, message)
                    self.assertIn("latest " + family, message)
                    self.assertNotIn(other, message)

    def test_claude_plugin_identity_wins_over_inherited_codex_thread(self):
        env = environment("claude")
        env["CODEX_THREAD_ID"] = "inherited-parent-thread"
        self.assertIn("latest Haiku", context(run_hook("SessionStart", {}, env)))

    def test_codex_thread_identifies_non_plugin_invocation(self):
        env = environment()
        env["CODEX_THREAD_ID"] = "current-thread"
        self.assertIn("latest Luna", context(run_hook("SessionStart", {}, env)))

    def test_unknown_host_does_not_silently_prescribe_haiku(self):
        result = run_hook("SessionStart", {}, environment())
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, "")
        self.assertIn("--runtime", result.stderr)

    def test_explicit_launcher_runtime_wins_over_inherited_environment(self):
        for runtime, family, inherited in (("claude", "Haiku", "codex"),
                                           ("codex", "Luna", "claude")):
            result = subprocess.run([
                sys.executable, str(PLUGIN / "scripts/research_policy.py"),
                "--runtime", runtime, "--event", "session",
            ], input="{}", text=True, capture_output=True, env=environment(inherited),
                timeout=10)
            self.assertIn("latest " + family, context(result))

    def test_codex_tools_never_receive_claude_model_or_provider_rules(self):
        env = environment("codex")
        env["ANTHROPIC_DEFAULT_HAIKU_MODEL"] = "foreign-provider-setting"
        for payload in (
            {"tool_name": "WebSearch", "tool_input": {"query": "sources"}},
            {"tool_name": "Agent", "tool_input": {"subagent_type": "swissknife:research"}},
            {"tool_name": "spawn_agent", "tool_input": {"agent_type": "swissknife_research"}},
        ):
            result = run_hook("PreToolUse", payload, env)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout, "")

    def test_research_workers_do_not_receive_coordinator_instructions(self):
        for runtime, role in (("claude", "swissknife:research"), ("codex", "swissknife_research")):
            for event in ("SessionStart", "UserPromptSubmit"):
                result = run_hook(event, {"agent_type": role, "prompt": "Research sources"},
                                  environment(runtime))
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(result.stdout, "")

    def test_codex_plugin_design_guidance_points_to_bundled_skill(self):
        message = context(run_hook("UserPromptSubmit", {"prompt": "sistema il layout"},
                                   environment("codex")))
        self.assertIn(str(PLUGIN / "skills/design-system-generator/SKILL.md"), message)
        self.assertNotIn("Skill tool", message)
        self.assertNotIn(".agents/skills", message)

    def test_stop_checks_work_through_the_same_manifest_in_both_hosts(self):
        with tempfile.TemporaryDirectory(prefix="portable hook project ") as directory:
            config = Path(directory) / ".swissknife/check.cmd"
            config.parent.mkdir()
            for runtime in ("claude", "codex"):
                for command, expected in (("true", "passed"), ("exit 3", "failed: exit 3")):
                    config.write_text(command)
                    result = run_hook("Stop", {"cwd": directory}, environment(runtime))
                    self.assertEqual(result.returncode, 0, result.stderr)
                    self.assertIn(expected, result.stdout)


if __name__ == "__main__":
    unittest.main(verbosity=2)
