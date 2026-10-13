#!/usr/bin/env python3
"""Integration regressions for routing, model protection and native preparation."""
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import tomllib
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "plugin" / "scripts"))
from research_models import latest_luna

spec = importlib.util.spec_from_file_location("vibe_launcher", ROOT / "tools" / "vibe.py")
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)


def hook(event, payload):
    env = dict(os.environ)
    for key in ("ANTHROPIC_DEFAULT_HAIKU_MODEL", "CLAUDE_CODE_SUBAGENT_MODEL",
                "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY",
                "ANTHROPIC_BASE_URL"):
        env.pop(key, None)
    result = subprocess.run(["bash", str(ROOT / "plugin" / "scripts" / "research-policy.sh"), event],
                            input=json.dumps(payload), text=True, capture_output=True,
                            env=env, timeout=10, check=True)
    return json.loads(result.stdout) if result.stdout.strip() else None


def catalog(model="gpt-6-luna"):
    return [{"model": model, "defaultReasoningEffort": "medium",
             "supportedReasoningEfforts": [{"reasoningEffort": "medium"}]}]


class ResearchPolicy(unittest.TestCase):
    def test_request_inside_mixed_prompt_does_not_need_a_build_cue(self):
        for prompt in ["Fai una ricerca sul web", "Prima sistema il testo, poi cerca informazioni aggiornate",
                       "Look up the alternatives and then explain them", "调查一下这个框架的最新资料"]:
            result = hook("prompt", {"prompt": prompt})
            self.assertIn("MUST delegate", result["hookSpecificOutput"]["additionalContext"])

    def test_internal_messages_do_not_receive_new_research_instructions(self):
        for payload in [{"prompt": "<task-notification>research completed</task-notification>"},
                        {"prompt": "research", "isMeta": True},
                        {"prompt": "This session is being continued. research"}, {"prompt": ""}]:
            self.assertIsNone(hook("prompt", payload))

    def test_all_parallel_research_spawns_are_protected_and_fields_preserved(self):
        for requested in [None, "opus", "sonnet", "haiku"]:
            args = {"subagent_type": "vibe-next:research", "prompt": "Find sources",
                    "run_in_background": True, "description": "Independent slice"}
            if requested:
                args["model"] = requested
            result = hook("tool", {"tool_name": "Agent", "tool_input": args})
            updated = result["hookSpecificOutput"]["updatedInput"] if result else args
            self.assertEqual(updated, {**args, "model": "haiku"})

    def test_foreign_agents_and_intentional_model_choices_are_untouched(self):
        for role in ["another-plugin:research", "another-plugin:planner", "general-purpose", "fork"]:
            self.assertIsNone(hook("tool", {"tool_name": "Agent", "tool_input":
                              {"subagent_type": role, "model": "opus", "prompt": "Work"}}))

    def test_web_calls_are_delegated_without_permission_bypass(self):
        for tool in ["WebSearch", "WebFetch"]:
            main = hook("tool", {"tool_name": tool, "tool_input": {"query": "current docs"}})
            self.assertEqual(main["hookSpecificOutput"]["permissionDecision"], "deny")
            self.assertIsNone(hook("tool", {"tool_name": tool, "tool_input": {},
                                            "agent_type": "vibe-next:research"}))

    def test_future_luna_generation_wins_and_hidden_models_are_excluded(self):
        models = [{"model": "gpt-5.6-luna"}, {"model": "gpt-6-luna"},
                  {"model": "gpt-6.1-luna"}, {"model": "gpt-7-luna", "hidden": True},
                  {"model": "gpt-8-astra"}]
        self.assertEqual(latest_luna(models), "gpt-6.1-luna")

    def test_no_luna_does_not_fall_back_to_main_model(self):
        with self.assertRaises(RuntimeError):
            latest_luna([{"model": "gpt-6.1-sol"}])

    def test_native_configuration_is_repeatable_and_preserves_existing_guidance(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            (target / "AGENTS.md").write_text("# Existing guidance\nPreserve the API contract.\n")
            (target / ".codex").mkdir()
            (target / ".codex" / "config.toml").write_text('model = "gpt-6.1-sol"\nweb_search = "cached"\n[agents]\nmax_concurrent_threads_per_session = 3\n')
            for model in ["gpt-6-luna", "gpt-6.1-luna"]:
                with patch.object(launcher, "model_catalog", return_value=catalog(model)):
                    self.assertEqual(launcher.prepare_codex(target, ["codex"]), model)
            agent = tomllib.loads((target / ".codex" / "agents" / "vibe_research.toml").read_text())
            config = tomllib.loads((target / ".codex" / "config.toml").read_text())
            self.assertEqual(agent["model"], "gpt-6.1-luna")
            self.assertEqual(agent["web_search"], "live")
            self.assertFalse(agent["agents"]["enabled"])
            self.assertEqual(config["web_search"], "disabled")
            self.assertEqual(config["model"], "gpt-6.1-sol")
            self.assertEqual(config["agents"]["max_concurrent_threads_per_session"], 3)
            guidance = (target / "AGENTS.md").read_text()
            self.assertIn("Preserve the API contract.", guidance)
            self.assertEqual(guidance.count("<!-- vibe-next research start -->"), 1)
            self.assertIn("latest Luna", guidance)
            self.assertFalse((target / ".codex" / "hooks.json").exists())

    def test_unmanaged_research_role_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            path = target / ".codex" / "agents" / "vibe_research.toml"
            path.parent.mkdir(parents=True)
            path.write_text('name = "vibe_research"\nmodel = "custom"\n')
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                with self.assertRaises(RuntimeError):
                    launcher.prepare_codex(target, ["codex"])
            self.assertIn('model = "custom"', path.read_text())


if __name__ == "__main__":
    unittest.main(verbosity=2)
