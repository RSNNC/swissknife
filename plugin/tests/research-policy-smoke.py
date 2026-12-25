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
from contextlib import contextmanager

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "plugin" / "scripts"))
from research_models import latest_model

spec = importlib.util.spec_from_file_location("swissknife_launcher", ROOT / "tools" / "swissknife.py")
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)


def hook(event, payload, lumo=False):
    env = dict(os.environ)
    env.pop("PLUGIN_ROOT", None)
    env.pop("LUMO_CLI", None)
    if lumo:
        env["LUMO_CLI"] = "1"
    env["CLAUDE_PLUGIN_ROOT"] = str(ROOT / "plugin")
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
    def setUp(self):
        # Codex without the plugin, unless a test says otherwise; no real app-server starts.
        hooks = patch.object(launcher, "codex_plugin_hooks", return_value=[])
        hooks.start()
        self.addCleanup(hooks.stop)

    def test_request_inside_mixed_prompt_does_not_need_a_build_cue(self):
        for prompt in ["Fai una ricerca sul web", "Prima sistema il testo, poi cerca informazioni aggiornate",
                       "Look up the alternatives and then explain them"]:
            result = hook("prompt", {"prompt": prompt})
            self.assertIn("MUST delegate", result["hookSpecificOutput"]["additionalContext"])

    def test_internal_messages_do_not_receive_new_research_instructions(self):
        for payload in [{"prompt": "<task-notification>research completed</task-notification>"},
                        {"prompt": "research", "isMeta": True},
                        {"prompt": "This session is being continued. research"}, {"prompt": ""}]:
            self.assertIsNone(hook("prompt", payload))

    def test_all_parallel_research_spawns_are_protected_and_fields_preserved(self):
        for requested in [None, "opus", "sonnet", "haiku"]:
            args = {"subagent_type": "swissknife:research", "prompt": "Find sources",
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
                                            "agent_type": "swissknife:research"}))

    def test_lumo_cli_is_its_own_runtime_with_instructions_and_no_blocks(self):
        session = hook("session", {}, lumo=True)["hookSpecificOutput"]["additionalContext"]
        prompt = hook("prompt", {"prompt": "Fai una ricerca sul web"}, lumo=True)
        prompt = prompt["hookSpecificOutput"]["additionalContext"]
        for text in (session, prompt):
            self.assertIn("'swissknife:research'", text)
            self.assertIn("web_search", text)
            self.assertIn("Lumo messages", text)
            self.assertNotIn("Haiku", text)
        self.assertIn("agentModels", session)
        design = hook("prompt", {"prompt": "Rifai il layout della pagina"}, lumo=True)
        self.assertNotIn("does not see images", session + design["hookSpecificOutput"]["additionalContext"])
        for tool, args in [("WebSearch", {"query": "docs"}), ("WebFetch", {}),
                           ("Agent", {"subagent_type": "swissknife:research", "prompt": "Find"})]:
            self.assertIsNone(hook("tool", {"tool_name": tool, "tool_input": args}, lumo=True))
        self.assertNotIn("web_search", hook("session", {})["hookSpecificOutput"]["additionalContext"])

    def test_future_luna_generation_wins_and_hidden_models_are_excluded(self):
        models = [{"model": "gpt-5.6-luna"}, {"model": "gpt-6-luna"},
                  {"model": "gpt-6.1-luna"}, {"model": "gpt-7-luna", "hidden": True},
                  {"model": "gpt-8-astra"}]
        self.assertEqual(latest_model(models, "luna"), "gpt-6.1-luna")

    def test_no_luna_does_not_fall_back_to_main_model(self):
        with self.assertRaises(RuntimeError):
            latest_model([{"model": "gpt-6.1-sol"}], "luna")

    def test_native_configuration_is_repeatable_and_preserves_existing_guidance(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            (target / "AGENTS.md").write_text(
                "# Existing guidance\nPreserve the API contract.\n\n"
                "<!-- swissknife explanations start -->\nOld always-on explanation guide.\n"
                "<!-- swissknife explanations end -->\n")
            (target / ".codex").mkdir()
            (target / ".codex" / "config.toml").write_text('model = "gpt-6.1-sol"\nweb_search = "cached"\n[agents]\nmax_concurrent_threads_per_session = 3\n')
            (target / ".codex" / "hooks.json").write_text(json.dumps({"hooks": {
                "Stop": [{"hooks": [{"type": "command", "command": "echo foreign-stop"}]}],
                "UserPromptSubmit": [{"hooks": [{"type": "command", "command": "echo foreign-prompt"}]}],
            }}))
            for model in ["gpt-6-luna", "gpt-6.1-luna"]:
                with patch.object(launcher, "model_catalog", return_value=catalog(model)):
                    self.assertEqual(launcher.prepare_codex(target, ["codex"]), model)
            agent = tomllib.loads((target / ".codex" / "agents" / "swissknife_research.toml").read_text())
            config = tomllib.loads((target / ".codex" / "config.toml").read_text())
            self.assertEqual(agent["model"], "gpt-6.1-luna")
            self.assertEqual(agent["web_search"], "live")
            self.assertFalse(agent["agents"]["enabled"])
            self.assertEqual(config["web_search"], "disabled")
            self.assertEqual(config["model"], "gpt-6.1-sol")
            self.assertEqual(config["agents"]["max_concurrent_threads_per_session"], 3)
            guidance = (target / "AGENTS.md").read_text()
            self.assertIn("Preserve the API contract.", guidance)
            self.assertEqual(guidance.count("<!-- swissknife research start -->"), 1)
            self.assertNotIn("<!-- swissknife explanations start -->", guidance)
            self.assertNotIn("Old always-on explanation guide.", guidance)
            self.assertEqual((target / ".agents" / "skills" / "swissknife-explain" / "SKILL.md").read_text(),
                             (ROOT / "plugin" / "skills" / "swissknife-explain" / "SKILL.md").read_text())
            shared = target / ".agents" / "skills" / "design-system-generator"
            self.assertEqual((shared / "SKILL.md").read_text(),
                             (ROOT / "plugin" / "skills" / "design-system-generator" / "SKILL.md").read_text())
            self.assertTrue((shared / "references" / "catalogo.md").exists())
            self.assertTrue((shared / launcher.SKILL_MARKER).exists())
            self.assertFalse(list(shared.rglob("__pycache__")))
            self.assertIn("latest Luna", guidance)
            hooks = json.loads((target / ".codex" / "hooks.json").read_text())["hooks"]
            prompt_commands = [h["command"] for group in hooks["UserPromptSubmit"] for h in group["hooks"]]
            self.assertEqual(prompt_commands.count(launcher.codex_prompt_command()), 1)
            self.assertIn("echo foreign-prompt", prompt_commands)
            self.assertEqual(hooks["Stop"][0]["hooks"][0]["command"], "echo foreign-stop")
            stop_commands = [h["command"] for group in hooks["Stop"] for h in group["hooks"]]
            self.assertEqual(stop_commands.count(launcher.codex_stop_command()), 1)
            # Codex lists hooks by statusMessage ("Unnamed hook" without it): owned hooks are named.
            owned = {h["command"]: h.get("statusMessage") for event in ("UserPromptSubmit", "Stop")
                     for group in hooks[event] for h in group["hooks"]}
            self.assertEqual(owned[launcher.codex_prompt_command()], "Swissknife (launcher): prompt routing")
            self.assertEqual(owned[launcher.codex_stop_command()], "Swissknife (launcher): acceptance check")

    def test_files_managed_under_the_former_name_are_migrated(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            old_hook = "python3 /old/checkout/plugin/scripts/research_policy.py --runtime codex --event prompt"
            (target / "AGENTS.md").write_text(
                "# Existing guidance\nKeep me.\n\n<!-- vibe-next research start -->\nOld routing.\n"
                "<!-- vibe-next research end -->\n")
            agents = target / ".codex" / "agents"
            agents.mkdir(parents=True)
            (agents / "vibe_research.toml").write_text("# Managed by VIBE NEXT. Old.\nname = \"vibe_research\"\n")
            (agents / "vibe_mine.toml").write_text('name = "vibe_mine"\n')
            (target / ".codex" / "vibe-design-routing.json").write_text(json.dumps(
                {"managed_by": "vibe-next", "runtime": "codex", "roles": {}, "hook_commands": [old_hook]}))
            (target / ".codex" / "hooks.json").write_text(json.dumps({"hooks": {"UserPromptSubmit": [
                {"hooks": [{"type": "command", "command": old_hook}]},
                {"hooks": [{"type": "command", "command": "echo foreign-prompt"}]}]}}))
            old_skill = target / ".agents" / "skills" / "vibe-explain"
            old_skill.mkdir(parents=True)
            (old_skill / "SKILL.md").write_text("---\nname: vibe-explain\n---\n<!-- Managed by VIBE NEXT. -->\n")
            shared = target / ".agents" / "skills" / "design-system-generator"
            shared.mkdir()
            (shared / launcher.LEGACY_SKILL_MARKER).write_text("old\n")
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                launcher.prepare_codex(target, ["codex"])
            guidance = (target / "AGENTS.md").read_text()
            self.assertIn("Keep me.", guidance)
            self.assertNotIn("vibe-next research", guidance)
            self.assertNotIn("Old routing.", guidance)
            self.assertFalse((agents / "vibe_research.toml").exists())
            self.assertTrue((agents / "vibe_mine.toml").exists())
            self.assertTrue((agents / "swissknife_research.toml").exists())
            self.assertFalse((target / ".codex" / "vibe-design-routing.json").exists())
            self.assertFalse(old_skill.exists())
            self.assertTrue((shared / launcher.SKILL_MARKER).exists())
            prompts = [h["command"] for group in json.loads((target / ".codex" / "hooks.json").read_text())
                       ["hooks"]["UserPromptSubmit"] for h in group["hooks"]]
            self.assertNotIn(old_hook, prompts)
            self.assertIn("echo foreign-prompt", prompts)

    def test_unmanaged_research_role_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            path = target / ".codex" / "agents" / "swissknife_research.toml"
            path.parent.mkdir(parents=True)
            path.write_text('name = "swissknife_research"\nmodel = "custom"\n')
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                with self.assertRaises(RuntimeError):
                    launcher.prepare_codex(target, ["codex"])
            self.assertIn('model = "custom"', path.read_text())

    def test_unmanaged_explanation_skill_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            path = target / ".agents" / "skills" / "swissknife-explain" / "SKILL.md"
            path.parent.mkdir(parents=True)
            path.write_text("Existing project skill.\n")
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                with self.assertRaises(RuntimeError):
                    launcher.prepare_codex(target, ["codex"])
            self.assertEqual(path.read_text(), "Existing project skill.\n")
            self.assertFalse((target / "AGENTS.md").exists())
            self.assertFalse((target / ".codex" / "config.toml").exists())

    def test_unmanaged_shared_skill_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            path = target / ".agents" / "skills" / "design-system-generator" / "SKILL.md"
            path.parent.mkdir(parents=True)
            path.write_text("Project copy edited by hand.\n")
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                with self.assertRaises(RuntimeError):
                    launcher.prepare_codex(target, ["codex"])
            self.assertEqual(path.read_text(), "Project copy edited by hand.\n")
            self.assertFalse((target / "AGENTS.md").exists())

    def test_scoped_trust_preserves_foreign_hashes_and_disabled_settings(self):
        target = Path("/project with spaces")
        original = {"foreign": {"enabled": False, "trusted_hash": "old-hash"}}

        @contextmanager
        def session(*args, **kwargs):
            def request(i, method, params):
                if method == "hooks/list":
                    return {"data": [{"hooks": [{"command": launcher.codex_prompt_command(),
                        "sourcePath": str(target / ".codex" / "hooks.json"), "enabled": True,
                        "key": "our.project:prompt", "currentHash": "our-current-hash"},
                        {"command": launcher.codex_stop_command(),
                         "sourcePath": str(target / ".codex" / "hooks.json"), "enabled": True,
                         "key": "our.project:stop", "currentHash": "our-stop-hash"}]}]}
                return {"layers": [{"config": {"hooks": {"state": original}}}]}
            yield request

        with patch.object(launcher, "metadata_session", session):
            flags = launcher.codex_hook_trust(["codex"], target)
        state = tomllib.loads(flags[1])["hooks"]["state"]
        self.assertEqual(state["foreign"], original["foreign"])
        self.assertEqual(state["our.project:prompt"]["trusted_hash"], "our-current-hash")
        self.assertEqual(state["our.project:stop"]["trusted_hash"], "our-stop-hash")
        self.assertEqual(original, {"foreign": {"enabled": False, "trusted_hash": "old-hash"}})

    def test_optional_native_acceptance_disable_is_preserved_but_routing_is_required(self):
        target = Path("/project")
        for prompt_enabled in (True, False):
            @contextmanager
            def session(*args, **kwargs):
                def request(i, method, params):
                    if method == "hooks/list":
                        return {"data": [{"hooks": [
                            {"command": launcher.codex_prompt_command(),
                             "sourcePath": str(target / ".codex/hooks.json"),
                             "enabled": prompt_enabled, "key": "our:prompt", "currentHash": "p"},
                            {"command": launcher.codex_stop_command(),
                             "sourcePath": str(target / ".codex/hooks.json"),
                             "enabled": False, "key": "our:stop", "currentHash": "s"}]}]}
                    return {"layers": [{"config": {"hooks": {"state": {
                        "our:stop": {"enabled": False, "trusted_hash": "old-stop-hash"}}}}}]}
                yield request
            with patch.object(launcher, "metadata_session", session):
                if not prompt_enabled:
                    with self.assertRaises(RuntimeError):
                        launcher.codex_hook_trust(["codex"], target)
                else:
                    flags = launcher.codex_hook_trust(["codex"], target)
                    state = tomllib.loads(flags[1])["hooks"]["state"]
                    self.assertEqual(state["our:stop"],
                                     {"enabled": False, "trusted_hash": "old-stop-hash"})
                    self.assertEqual(state["our:prompt"]["trusted_hash"], "p")


if __name__ == "__main__":
    unittest.main(verbosity=2)
