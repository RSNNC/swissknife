#!/usr/bin/env python3
"""Activity dispatch, native role installation and scoped model protection."""
import importlib.util
import json
import os
import re
import subprocess
import sys
import tempfile
import tomllib
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
SKILL = ROOT / "plugin" / "skills" / "design-system-generator"
sys.path.insert(0, str(ROOT / "plugin" / "scripts"))
from research_policy import handle, routing_context
from instradamento import load_routing, markdown, route

spec = importlib.util.spec_from_file_location("design_launcher", ROOT / "tools" / "swissknife.py")
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)


def catalog():
    return [{"model": model, "defaultReasoningEffort": "medium",
             "supportedReasoningEfforts": [{"reasoningEffort": "medium"}]}
            for model in ("gpt-6-luna", "gpt-6.1-terra", "gpt-6.1-sol", "gpt-6-astra")]


class DesignRouting(unittest.TestCase):
    def setUp(self):
        # By default the tests describe Codex without the plugin; no real app-server starts.
        hooks = patch.object(launcher, "codex_plugin_hooks", return_value=[])
        hooks.start()
        self.addCleanup(hooks.stop)

    def test_activity_contract_has_complete_coverage_without_routine_escalation(self):
        groups = {
            "collect": {"sources"},
            "visual": {"visit", "site-analysis", "motion", "visual-qa"},
            "direction": {"direction", "path-look"},
            "judge": {"direction-judgment"},
            "build": {"project", "research-plan", "comparison", "direction-record", "path-build", "tokens",
                      "components", "language", "catalog", "technical-qa", "integration"},
            "collect,build": {"history", "history-update"},
            "build,visual": {"assets", "accessibility-performance"},
        }
        expected = {activity for activities in groups.values() for activity in activities} | {"escalation"}
        self.assertEqual({item["id"] for item in load_routing()["activities"]}, expected)
        for runtime in ("codex", "claude"):
            for roles, activities in groups.items():
                for activity in activities:
                    with self.subTest(runtime=runtime, activity=activity):
                        plan = route(runtime, activity)
                        self.assertEqual([d["role"] for d in plan["delegations"]], roles.split(","))
                        self.assertNotIn("review", roles)
                        for worker in plan["delegations"]:
                            if runtime == "codex":
                                self.assertEqual(worker["fork_turns"], "none")
                            else:
                                self.assertNotIn("fork_turns", worker)

    def test_native_dispatch_uses_the_agreed_models_and_tools(self):
        for runtime, tool, expected in (
            ("codex", "spawn_agent", {"sources": ("swissknife_research", "latest-luna"),
              "motion": ("swissknife_design_visual", "latest-terra"),
              "direction": ("swissknife_design_direction", "latest-astra"),
              "direction-judgment": ("swissknife_design_judge", "latest-astra"),
              "direction-record": ("swissknife_design_build", "latest-sol")}),
            ("claude", "Agent", {"sources": ("swissknife:research", "haiku"),
              "motion": ("swissknife:design-visual", "sonnet"),
              "direction": ("swissknife:design-direction", "opus"),
              "direction-judgment": ("swissknife:design-judge", "opus"),
              "direction-record": ("swissknife:design-build", "sonnet")}),
        ):
            for activity, (role, model) in expected.items():
                plan = route(runtime, activity)
                self.assertEqual(plan["tool"], tool)
                self.assertEqual(plan["delegations"][0]["agent_type"], role)
                self.assertEqual(plan["delegations"][0]["model"], model)

    def test_escalation_requires_a_reason_and_uses_only_astra_or_opus(self):
        for runtime, model in (("codex", "latest-astra"), ("claude", "opus")):
            for reason in (None, "", "  "):
                with self.assertRaises(ValueError):
                    route(runtime, "escalation", escalation_reason=reason)
            plan = route(runtime, "escalation", escalation_reason="Interrupted transition remains inconsistent; evidence trace.json")
            self.assertEqual(plan["delegations"][0]["model"], model)

    def test_cli_rejects_implicit_host_or_unknown_activity(self):
        script = str(SKILL / "scripts" / "instradamento.py")
        for args in ([], ["--runtime", "other"], ["--runtime", "codex", "--activity", "guess"]):
            result = subprocess.run([sys.executable, script, *args], capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, "")
        result = subprocess.run([sys.executable, script, "--runtime", "codex", "--activity", "motion"],
                                capture_output=True, text=True, check=True)
        self.assertEqual(json.loads(result.stdout)["delegations"][0]["model"], "latest-terra")

    def test_published_tables_and_native_claude_definitions_match_dispatch(self):
        for runtime in ("codex", "claude"):
            document = (SKILL / "references" / f"esecuzione-{runtime}.md").read_text()
            self.assertEqual(document[document.index("| Attività"):].strip(), markdown(runtime))
        for assignment in load_routing()["profiles"]["claude"]["roles"].values():
            source = (ROOT / "plugin" / "agents" / f"{assignment['source']}.md").read_text()
            frontmatter = source.split("---", 2)[1]
            # <alias>[1m] is the newest version even from a session on an older one of the same family.
            newest = "" if assignment["source"] == "research" else "[1m]"
            self.assertEqual(re.search(r"(?m)^model: (.+)$", frontmatter)[1], assignment["model"] + newest)
            effort = re.search(r"(?m)^effort: (.+)$", frontmatter)
            self.assertEqual(effort[1] if effort else None, assignment.get("effort"),
                             "the reasoning level in the frontmatter must be the one in the routing table")
            self.assertIsNone(re.search(r"(?m)^tools:", frontmatter), "Browser MCP must be inherited from the host")
            self.assertIn("Agent", re.search(r"(?m)^disallowedTools: (.+)$", frontmatter)[1])

    def test_owned_claude_roles_leave_the_model_to_their_definition_preserving_arguments_and_permissions(self):
        with patch.dict(os.environ, {}, clear=True):
            for role in ("design-visual", "design-direction", "design-judge", "design-build", "design-review"):
                for tool in ("Agent", "Task"):
                    args = {"subagent_type": f"swissknife:{role}", "model": "haiku", "prompt": "Assigned work",
                            "description": "Scoped activity", "run_in_background": False}
                    output = handle({"tool_name": tool, "tool_input": args}, "claude", "tool")["hookSpecificOutput"]
                    del args["model"]
                    self.assertEqual(output["updatedInput"], args)
                    self.assertNotIn("permissionDecision", output)
                    self.assertIsNone(handle({"tool_name": tool, "tool_input": args}, "claude", "tool"))
            self.assertIsNone(handle({"tool_name": "Agent", "tool_input": {
                "subagent_type": "foreign:design-visual", "model": "opus"}}, "claude", "tool"))

    def test_lumo_maps_every_design_role_because_it_does_not_know_the_suffix(self):
        lumo = json.loads((ROOT / "plugin/.lumo-plugin/plugin.json").read_text())
        claude = json.loads((ROOT / "plugin/.claude-plugin/plugin.json").read_text())
        self.assertEqual((lumo["name"], lumo["version"]), (claude["name"], claude["version"]))
        expected = {"opus": {"model": "lumo-max", "reasoning": False}, "sonnet": {"model": "lumo-lite", "reasoning": True}}
        self.assertEqual(lumo["agentModels"], {
            entry["source"]: expected[entry["model"]]
            for entry in load_routing()["profiles"]["claude"]["roles"].values() if entry["source"] != "research"})

    def test_alias_override_cannot_silently_change_a_design_model(self):
        with patch.dict(os.environ, {"ANTHROPIC_DEFAULT_SONNET_MODEL": "different-model"}, clear=True):
            result = handle({"tool_name": "Agent", "tool_input": {"subagent_type": "swissknife:design-visual"}}, "claude", "tool")
            self.assertEqual(result["hookSpecificOutput"]["permissionDecision"], "deny")
            self.assertIsNone(handle({"tool_name": "Agent", "tool_input": {
                "subagent_type": "swissknife:research", "model": "haiku"}}, "claude", "tool"))

    def test_source_search_stays_with_collection_and_workers_do_not_get_coordinator_rules(self):
        for role in ("swissknife:design-visual", "swissknife:design-direction", "swissknife:design-judge",
                     "swissknife:design-build", "swissknife:design-review"):
            result = handle({"agent_type": role, "tool_name": "WebSearch", "tool_input": {}}, "claude", "tool")
            self.assertEqual(result["hookSpecificOutput"]["permissionDecision"], "deny")
            self.assertIsNone(handle({"agent_type": role}, "claude", "session"))
            self.assertIsNone(handle({"agent_type": role, "prompt": "analizza il design system"}, "claude", "prompt"))
        self.assertIn("swissknife_design_visual", routing_context("codex"))
        for runtime, direction, judge in (("codex", "swissknife_design_direction", "swissknife_design_judge"),
                                          ("claude", "swissknife:design-direction", "swissknife:design-judge")):
            self.assertIn(f"direction: '{direction}'", routing_context(runtime))
            self.assertIn(f"judge: '{judge}'", routing_context(runtime))
        self.assertNotIn("swissknife:design-visual", routing_context("codex"))

    def test_codex_prepares_exact_models_without_changing_main_or_permissions(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            (target / ".codex").mkdir()
            (target / ".codex/config.toml").write_text('model = "my-main-model"\nsandbox_mode = "read-only"\n[agents]\nmax_concurrent_threads_per_session = 2\n')
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                launcher.prepare_codex(target, ["codex"])
                first = {p.name: p.read_text() for p in (target / ".codex/agents").glob("*.toml")}
                launcher.prepare_codex(target, ["codex"])
            self.assertEqual(first, {p.name: p.read_text() for p in (target / ".codex/agents").glob("*.toml")})
            for role, model in (("visual", "gpt-6.1-terra"), ("direction", "gpt-6-astra"), ("judge", "gpt-6-astra"),
                                ("build", "gpt-6.1-sol"), ("review", "gpt-6-astra")):
                agent = tomllib.loads(first[f"swissknife_design_{role}.toml"])
                self.assertEqual(agent["model"], model)
                self.assertEqual(agent["model_reasoning_effort"], "medium")
                self.assertEqual(agent["web_search"], "disabled")
                self.assertNotIn("sandbox_mode", agent)
                self.assertFalse(agent["agents"]["enabled"])
            config = tomllib.loads((target / ".codex/config.toml").read_text())
            self.assertEqual(config["model"], "my-main-model")
            self.assertEqual(config["sandbox_mode"], "read-only")
            self.assertEqual(config["agents"]["max_concurrent_threads_per_session"], 2)

    def test_newer_family_model_replaces_the_previous_one_at_the_next_preparation(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            newer = [{**catalog()[0], "model": f"gpt-{version}"} for version in
                     ("6.3-astra", "6.10-astra", "6.2-sol", "7-terra")]
            hidden = {**catalog()[0], "model": "gpt-8-sol", "hidden": True}
            for models, expected in (
                (catalog(), {"visual": "gpt-6.1-terra", "build": "gpt-6.1-sol", "judge": "gpt-6-astra"}),
                ([*newer, hidden, *catalog()],
                 {"visual": "gpt-7-terra", "build": "gpt-6.2-sol", "direction": "gpt-6.10-astra",
                  "judge": "gpt-6.10-astra", "review": "gpt-6.10-astra", "collect": "gpt-6-luna"}),
            ):
                with patch.object(launcher, "model_catalog", return_value=models):
                    launcher.prepare_codex(target, ["codex"])
                status = json.loads((target / ".codex/swissknife-design-routing.json").read_text())["roles"]
                for role, model in expected.items():
                    self.assertEqual(status[role]["model"], model)
                    agent = tomllib.loads((target / f".codex/agents/{status[role]['agent_type']}.toml").read_text())
                    self.assertEqual(agent["model"], model)

    def test_missing_family_removes_stale_managed_role_without_substitution(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                launcher.prepare_codex(target, ["codex"])
            available = [m for m in catalog() if m["model"] != "gpt-6.1-terra"]
            with patch.object(launcher, "model_catalog", return_value=available):
                launcher.prepare_codex(target, ["codex"])
            self.assertFalse((target / ".codex/agents/swissknife_design_visual.toml").exists())
            status = json.loads((target / ".codex/swissknife-design-routing.json").read_text())["roles"]
            self.assertEqual(status["visual"]["status"], "unavailable")
            self.assertEqual(status["visual"]["model"], "latest-terra")
            self.assertEqual(status["build"]["status"], "prepared")
            self.assertEqual(status["collect"]["status"], "prepared")

    def test_hidden_model_or_unsupported_effort_is_not_installed(self):
        for variant in ("hidden", "unsupported-effort"):
            models = catalog()
            if variant == "hidden":
                models[1]["hidden"] = True
            else:
                models[1]["supportedReasoningEfforts"] = [{"reasoningEffort": "low"}]
            with tempfile.TemporaryDirectory() as directory:
                files, report = launcher.codex_agents(Path(directory), models)
                self.assertIsNone(files[Path(directory) / ".codex/agents/swissknife_design_visual.toml"])
                self.assertEqual(report["roles"]["visual"]["status"], "unavailable")

    def test_foreign_design_role_and_explicit_project_role_are_preserved(self):
        for variant in ("file", "config"):
            with tempfile.TemporaryDirectory() as directory:
                target = Path(directory)
                if variant == "file":
                    path = target / ".codex/agents/swissknife_design_visual.toml"
                    contents = 'name = "swissknife_design_visual"\nmodel = "custom"\n'
                else:
                    path = target / ".codex/config.toml"
                    contents = '[agents.swissknife_design_visual]\nconfig_file = "my-agent.toml"\n'
                path.parent.mkdir(parents=True)
                path.write_text(contents)
                with patch.object(launcher, "model_catalog", return_value=catalog()):
                    with self.assertRaises(RuntimeError):
                        launcher.prepare_codex(target, ["codex"])
                self.assertEqual(path.read_text(), contents)
                self.assertFalse((target / "AGENTS.md").exists())
                self.assertFalse((target / ".codex/swissknife-design-routing.json").exists())

    def test_launcher_migration_removes_old_owned_hooks_and_preserves_foreign_commands(self):
        import shlex
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "project"
            old = Path(directory) / "old-checkout"
            manifest = old / "plugin/.claude-plugin/plugin.json"
            manifest.parent.mkdir(parents=True)
            manifest.write_text(json.dumps({"name": "swissknife", "repository": "https://github.com/RSNNC/swissknife"}))
            old_prompt = shlex.join([sys.executable, str(old / "plugin/scripts/research_policy.py"),
                                     "--runtime", "codex", "--event", "prompt"])
            foreign = shlex.join([sys.executable, str(Path(directory) / "foreign/plugin/scripts/research_policy.py"),
                                 "--runtime", "codex", "--event", "prompt"])
            (target / ".codex").mkdir(parents=True)
            (target / ".codex/hooks.json").write_text(json.dumps({"hooks": {"UserPromptSubmit": [
                {"hooks": [{"type": "command", "command": old_prompt}, {"type": "command", "command": foreign}]}]}}))
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                launcher.prepare_codex(target, ["codex"])
            hooks = json.loads((target / ".codex/hooks.json").read_text())["hooks"]
            commands = [handler["command"] for group in hooks["UserPromptSubmit"] for handler in group["hooks"]]
            self.assertNotIn(old_prompt, commands)
            self.assertIn(foreign, commands)
            self.assertEqual(commands.count(launcher.codex_prompt_command()), 1)
            state = json.loads((target / ".codex/swissknife-design-routing.json").read_text())
            self.assertEqual(state["hook_commands"], [launcher.codex_prompt_command(), launcher.codex_stop_command()])

    def test_recorded_hook_survives_source_removal_but_not_extra_shell_commands(self):
        import shlex
        old = shlex.join([sys.executable, "/deleted-checkout/plugin/scripts/done_gate.py", "--runtime", "codex"])
        self.assertTrue(launcher.owned_hook(old, [old]))
        self.assertFalse(launcher.owned_hook(old, []))
        altered = old + " && echo user-command"
        self.assertFalse(launcher.owned_hook(altered, [altered]))


    def test_signed_hook_of_a_moved_checkout_is_removed_and_unsigned_foreign_kept(self):
        import shlex
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "project"
            moved = shlex.join(["/usr/bin/python3", "/moved-checkout/plugin/scripts/done_gate.py", "--runtime", "codex"])
            foreign = shlex.join(["/usr/bin/python3", "/other-checkout/plugin/scripts/done_gate.py", "--runtime", "codex"])
            (target / ".codex").mkdir(parents=True)
            (target / ".codex/hooks.json").write_text(json.dumps({"hooks": {"Stop": [
                {"hooks": [{"type": "command", "command": moved,
                            "statusMessage": "Vibe Next (launcher): acceptance check"}]},
                {"hooks": [{"type": "command", "command": foreign, "statusMessage": "Someone else"}]}]}}))
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                launcher.prepare_codex(target, ["codex"])
            hooks = json.loads((target / ".codex/hooks.json").read_text())["hooks"]
            commands = [handler["command"] for group in hooks["Stop"] for handler in group["hooks"]]
            self.assertNotIn(moved, commands)
            self.assertIn(foreign, commands)
            self.assertEqual(commands.count(launcher.codex_stop_command()), 1)
        signed = shlex.join(["/usr/bin/python3", "/gone/plugin/scripts/done_gate.py", "--runtime", "codex"])
        self.assertTrue(launcher.owned_hook(signed, [], "Swissknife (launcher): acceptance check"))
        self.assertFalse(launcher.owned_hook(signed + " && echo user-command", [], "Swissknife (launcher): x"))

    def test_installed_plugin_replaces_project_hooks_and_skills_but_not_roles_or_guidance(self):
        import shlex
        plugin_hook = {"pluginId": launcher.PLUGIN_ID, "eventName": "stop", "enabled": True,
                       "trustStatus": "trusted"}
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            foreign = shlex.join(["/usr/bin/python3", "/other/plugin/scripts/done_gate.py", "--runtime", "codex"])
            with patch.object(launcher, "model_catalog", return_value=catalog()):
                launcher.prepare_codex(target, ["codex"])
                self.assertTrue((target / ".codex/hooks.json").exists())
                self.assertTrue((target / ".agents/skills/writer").exists())
                (target / ".agents/skills/mine").mkdir()
                with patch.object(launcher, "codex_plugin_hooks", return_value=[plugin_hook]):
                    launcher.prepare_codex(target, ["codex"])
                    self.assertFalse((target / ".codex/hooks.json").exists())
                    for name in ("swissknife-explain", *launcher.SHARED_SKILLS):
                        self.assertFalse((target / ".agents/skills" / name).exists(), name)
                    self.assertTrue((target / ".agents/skills/mine").exists())
                    self.assertTrue((target / ".codex/agents/swissknife_design_build.toml").exists())
                    self.assertIn("<!-- swissknife research start -->", (target / "AGENTS.md").read_text())
                    state = json.loads((target / ".codex/swissknife-design-routing.json").read_text())
                    self.assertEqual((state["hooks"], state["hook_commands"]), ("plugin", []))
                    # Foreign hooks and a foreign skill under a managed name are left alone.
                    (target / ".codex/hooks.json").write_text(json.dumps({"hooks": {"Stop": [
                        {"hooks": [{"type": "command", "command": foreign}]}]}}))
                    (target / ".agents/skills/writer").mkdir()
                    (target / ".agents/skills/writer/SKILL.md").write_text("mine\n")
                    launcher.prepare_codex(target, ["codex"])
                    hooks = json.loads((target / ".codex/hooks.json").read_text())["hooks"]
                    self.assertEqual([h["command"] for g in hooks["Stop"] for h in g["hooks"]], [foreign])
                    self.assertEqual((target / ".agents/skills/writer/SKILL.md").read_text(), "mine\n")
                # Removing the plugin brings the launcher's copies back.
                with self.assertRaises(RuntimeError):
                    launcher.prepare_codex(target, ["codex"])
                (target / ".agents/skills/writer/SKILL.md").unlink()
                (target / ".agents/skills/writer").rmdir()
                launcher.prepare_codex(target, ["codex"])
            hooks = json.loads((target / ".codex/hooks.json").read_text())["hooks"]
            self.assertEqual([h["command"] for g in hooks["Stop"] for h in g["hooks"]],
                             [foreign, launcher.codex_stop_command()])
            self.assertTrue((target / ".agents/skills/writer").exists())
            state = json.loads((target / ".codex/swissknife-design-routing.json").read_text())
            self.assertEqual(state["hooks"], "project")

    def test_plugin_hooks_waiting_for_approval_are_reported(self):
        waiting = {"pluginId": launcher.PLUGIN_ID, "eventName": "userPromptSubmit", "enabled": True,
                   "trustStatus": "modified"}
        with tempfile.TemporaryDirectory() as directory, \
                patch.object(launcher, "model_catalog", return_value=catalog()), \
                patch.object(launcher, "codex_plugin_hooks", return_value=[waiting]), \
                patch("sys.stderr") as stderr:
            launcher.prepare_codex(Path(directory), ["codex"])
        self.assertIn("waiting for approval (userPromptSubmit)",
                      "".join(call.args[0] for call in stderr.write.call_args_list))


if __name__ == "__main__":
    unittest.main(verbosity=2)
