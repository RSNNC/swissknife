#!/usr/bin/env python3
"""Launch the native CLI with research and design activity routing."""
import argparse
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "plugin" / "scripts"))
from research_models import latest_model, model_catalog, metadata_session
from research_policy import routing_context
from instradamento import profile

MARKER = "# Managed by Swissknife."
# Whole skill folders copied into each Codex project, refreshed at every launch.
SHARED_SKILLS = ("design-system-generator", "writer")
# Roles that must follow the session's own model (writer decision, 5/12/2026): no model is
# fixed in their definition; the coordinator passes its own model when it spawns them.
SESSION_ROLES = ("writer", "editor")
SKILL_MARKER = ".managed-by-swissknife"
# The plugin was called vibe-next until 0.53.x. Its managed files are recognised
# only by its own markers and removed when a project is prepared again.
LEGACY_NAME = "vibe-next"
LEGACY_MARKER = "# Managed by VIBE NEXT."
LEGACY_SKILL_MARKER = ".managed-by-vibe-next"
# The plugin as Codex installs it from the Swissknife marketplace.
PLUGIN_ID = "swissknife@swissknife"


def legacy_codex_files(target):
    """Former managed files: (paths to delete, recorded hook commands, folders to delete)."""
    paths, hooks, folders = [], [], []
    for path in sorted((target / ".codex" / "agents").glob("vibe_*.toml")):
        if path.read_text().startswith(LEGACY_MARKER):
            paths.append(path)
    routing = target / ".codex" / "vibe-design-routing.json"
    if routing.exists():
        try:
            data = json.loads(routing.read_text())
        except ValueError:
            data = None
        if isinstance(data, dict) and data.get("managed_by") == LEGACY_NAME:
            paths.append(routing)
            hooks = [command for command in data.get("hook_commands", []) if isinstance(command, str)]
    explain = target / ".agents" / "skills" / "vibe-explain"
    if (explain / "SKILL.md").exists() and "<!-- Managed by VIBE NEXT. -->" in (explain / "SKILL.md").read_text():
        folders.append(explain)
    return paths, hooks, folders


def without_legacy_guidance(guidance):
    for name in ("research", "explanations"):
        start, end = f"<!-- {LEGACY_NAME} {name} start -->", f"<!-- {LEGACY_NAME} {name} end -->"
        if start in guidance and end in guidance:
            before, remainder = guidance.split(start, 1)
            _, after = remainder.split(end, 1)
            guidance = before.rstrip() + after
    return guidance


def codex_prompt_command():
    return shlex.join([sys.executable, str(ROOT / "plugin" / "scripts" / "research_policy.py"),
                       "--runtime", "codex", "--event", "prompt"])


def codex_stop_command():
    return shlex.join([sys.executable, str(ROOT / "plugin" / "scripts" / "done_gate.py"),
                       "--runtime", "codex"])


def codex_plugin_hooks(command, target):
    """Hooks of the installed Swissknife plugin that Codex loads for this project.

    Empty when the plugin is absent or disabled: Codex then lists none of its hooks
    (verified 20/12/2026, Codex 0.179). A hook the owner disabled is still listed,
    with enabled false, and still means the plugin is present.
    """
    with metadata_session(command, cwd=target) as request:
        listing = request(2, "hooks/list", {"cwds": [str(target)]})
    return [hook for entry in listing["data"] for hook in entry.get("hooks", [])
            if hook.get("pluginId") == PLUGIN_ID]


def codex_hook_trust(command, target):
    # Trust only our exact generated definition for this invocation. Preserve
    # every existing hook-state setting; never bypass trust for foreign hooks.
    with metadata_session(command, cwd=target) as request:
        listing = request(2, "hooks/list", {"cwds": [str(target)]})
        matches = []
        for owned_command in (codex_prompt_command(), codex_stop_command()):
            found = [h for entry in listing["data"] for h in entry.get("hooks", [])
                     if h.get("command") == owned_command
                     and h.get("sourcePath") == str(target / ".codex" / "hooks.json")]
            if len(found) != 1 or (owned_command == codex_prompt_command()
                                   and not found[0].get("enabled")):
                raise RuntimeError("A Swissknife hook is missing or disabled; no session started")
            # Native disabling of optional acceptance remains an explicit choice.
            matches.extend(hook for hook in found if hook.get("enabled"))
        config = request(3, "config/read", {"cwd": str(target), "includeLayers": True})
    states = {}
    for layer in reversed(config.get("layers") or []):
        if layer.get("disabledReason"):
            continue
        for key, settings in ((layer["config"].get("hooks") or {}).get("state") or {}).items():
            states.setdefault(key, {}).update(settings)
    for hook in matches:
        states.setdefault(hook["key"], {})["trusted_hash"] = hook["currentHash"]
    encoded = []
    for key, settings in states.items():
        fields = []
        for field, value in settings.items():
            if value is None:
                continue
            if not isinstance(value, (str, bool)):
                raise RuntimeError("Unsupported hook-state setting; refusing to overwrite it")
            fields.append(f"{json.dumps(field)}={json.dumps(value)}")
        encoded.append(f"{json.dumps(key)}={{" + ",".join(fields) + "}")
    return ["-c", "hooks.state={" + ",".join(encoded) + "}"]


def managed_guidance(guidance, name, context):
    start = f"<!-- swissknife {name} start -->"
    end = f"<!-- swissknife {name} end -->"
    if start in guidance:
        if end not in guidance:
            raise RuntimeError(f"Incomplete existing Swissknife {name} guidance block")
        before, remainder = guidance.split(start, 1)
        _, after = remainder.split(end, 1)
        guidance = before.rstrip() + after
    if context is None:
        return guidance
    if not guidance.strip():
        guidance = "# Project instructions\n"
    return guidance.rstrip() + "\n\n" + start + "\n" + context + "\n" + end + "\n"


def atomic_write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent,
                                     delete=False) as file:
        file.write(content)
        temporary = file.name
    os.replace(temporary, path)


def generated_hook_script(command):
    """Recognize only the exact command forms emitted by this launcher."""
    try:
        args = shlex.split(command)
    except ValueError:
        return None
    if len(args) < 2:
        return None
    script = Path(args[1])
    expected = {"research_policy.py": ["--runtime", "codex", "--event", "prompt"],
                "done_gate.py": ["--runtime", "codex"]}
    if (not script.is_absolute() or script.parent.name != "scripts"
            or script.parent.parent.name != "plugin" or args[2:] != expected.get(script.name)):
        return None
    return script


# Status messages the launcher writes next to its hooks, now and under the former name.
LAUNCHER_STATUS_PREFIXES = ("Swissknife (launcher): ", "Vibe Next (launcher): ")


def owned_hook(command, recorded, status_message=""):
    script = generated_hook_script(command)
    if script is None:
        return False
    if command in recorded:
        return True
    # The launcher signs its hooks: the signature still identifies them after the
    # checkout they point to has been moved or deleted (vibe-next -> swissknife).
    if isinstance(status_message, str) and status_message.startswith(LAUNCHER_STATUS_PREFIXES):
        return True
    # Migrate older launchers that neither recorded nor signed their hooks. A matching
    # filename alone is insufficient: the previous checkout must identify this plugin.
    manifest = script.parent.parent / ".claude-plugin/plugin.json"
    try:
        data = json.loads(manifest.read_text())
    except (OSError, ValueError):
        return False
    repository = data.get("repository", "")
    return (data.get("name") in ("swissknife", LEGACY_NAME) and isinstance(repository, str)
            and repository.removesuffix(".git").rsplit("/", 1)[-1] in ("swissknife", LEGACY_NAME))


def codex_agents(target, catalog):
    """Prepare available roles without substituting a different model or effort."""
    files, statuses = {}, {}
    for key, assignment in profile("codex")["roles"].items():
        name = assignment["agent_type"]
        path = target / ".codex" / "agents" / f"{name}.toml"
        if path.exists() and not path.read_text().startswith(MARKER):
            raise RuntimeError(f"{name} already exists and is not managed by Swissknife")
        # "latest-<family>" follows the catalog; any other value is an exact model.
        model = assignment["model"]
        if model.startswith("latest-"):
            try:
                model = latest_model(catalog, model.removeprefix("latest-"))
            except RuntimeError:
                if key == "collect":
                    raise
        info = next((item for item in catalog if item.get("model") == model and not item.get("hidden")), None)
        effort = (info or {}).get("defaultReasoningEffort") if key == "collect" else assignment["effort"]
        supported = {item.get("reasoningEffort") for item in (info or {}).get("supportedReasoningEfforts", [])}
        status = {"agent_type": name, "model": model, "model_reasoning_effort": effort}
        if info is None or not effort or effort not in supported:
            reason = "model not exposed by the native catalog" if info is None else "reasoning effort not supported by the native catalog"
            if key == "collect":
                raise RuntimeError("The Luna catalog has no supported default reasoning effort")
            statuses[key] = {**status, "status": "unavailable", "reason": reason}
            # Remove a stale *managed* definition at commit time; it must not
            # advertise an unavailable model after the next launch.
            files[path] = None
            continue
        source = (ROOT / "plugin" / "agents" / f"{assignment['source']}.md").read_text()
        instructions = source.split("---", 2)[2].strip()
        if key == "collect":
            template = (ROOT / "codex" / "agents" / "swissknife_research.toml.in").read_text()
            rendered = template.replace("__LATEST_LUNA__", model).replace(
                "__REASONING_EFFORT__", effort).replace(
                "__RESEARCH_INSTRUCTIONS__", json.dumps(instructions, ensure_ascii=False))
        else:
            description = re.search(r"(?m)^description: (.+)$", source).group(1)
            template = (ROOT / "codex" / "agents" / "swissknife_design.toml.in").read_text()
            rendered = template.replace("__NAME__", name).replace("__MODEL__", model).replace(
                "__REASONING_EFFORT__", effort).replace(
                "__DESCRIPTION__", json.dumps(description, ensure_ascii=False)).replace(
                "__INSTRUCTIONS__", json.dumps(instructions, ensure_ascii=False))
        import tomllib
        tomllib.loads(rendered)
        files[path] = rendered
        statuses[key] = {**status, "status": "prepared"}
    import tomllib
    for source_name in SESSION_ROLES:
        name = f"swissknife_{source_name}"
        path = target / ".codex" / "agents" / f"{name}.toml"
        if path.exists() and not path.read_text().startswith(MARKER):
            raise RuntimeError(f"{name} already exists and is not managed by Swissknife")
        source = (ROOT / "plugin" / "agents" / f"{source_name}.md").read_text()
        instructions = source.split("---", 2)[2].strip()
        description = re.search(r"(?m)^description: (.+)$", source).group(1)
        template = (ROOT / "codex" / "agents" / "swissknife_session.toml.in").read_text()
        rendered = template.replace("__NAME__", name).replace(
            "__DESCRIPTION__", json.dumps(description, ensure_ascii=False)).replace(
            "__INSTRUCTIONS__", json.dumps(instructions, ensure_ascii=False))
        tomllib.loads(rendered)
        files[path] = rendered
        statuses[source_name] = {"agent_type": name, "model": "session", "status": "prepared"}

    return files, {"managed_by": "swissknife", "runtime": "codex", "roles": statuses}


def subagent_model_override(project_config):
    """A configured default subagent model would replace the session model for session roles."""
    import tomllib
    value = (project_config.get("agents") or {}).get("default_subagent_model")
    if value:
        return value
    home = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex") / "config.toml"
    try:
        return (tomllib.loads(home.read_text()).get("agents") or {}).get("default_subagent_model")
    except (OSError, ValueError):
        return None


def prepare_codex(target, command):
    catalog = model_catalog(command, cwd=target)
    # With the plugin installed, its own hooks and skills serve the project: the
    # launcher's copies would run twice (#16). Without it, the copies are needed.
    plugin_hooks = codex_plugin_hooks(command, target)
    agents, availability = codex_agents(target, catalog)
    model = availability["roles"]["collect"]["model"]
    availability_path = target / ".codex" / "swissknife-design-routing.json"
    previous = json.loads(availability_path.read_text()) if availability_path.exists() else {}
    if availability_path.exists() and (not isinstance(previous, dict) or previous.get("managed_by") != "swissknife"):
        raise RuntimeError("swissknife-design-routing.json already exists and is not managed by Swissknife")
    recorded = previous.get("hook_commands", [])
    if not isinstance(recorded, list) or not all(isinstance(command, str) for command in recorded):
        raise RuntimeError("Invalid managed hook command inventory")
    legacy_paths, legacy_hooks, legacy_folders = legacy_codex_files(target)
    recorded = recorded + legacy_hooks
    # Project defaults are inherited; the research role explicitly enables web
    # search in its own configuration. A CLI-wide override would affect children.
    config_path = target / ".codex" / "config.toml"
    config_text = config_path.read_text() if config_path.exists() else ""
    import tomllib
    config = tomllib.loads(config_text)
    fixed = subagent_model_override(config)
    if fixed:
        print(f"swissknife: agents.default_subagent_model = {fixed} is set; writer and editor will use it "
              "instead of the session model unless the coordinator passes its own model at spawn", file=sys.stderr)
    for assignment in profile("codex")["roles"].values():
        if assignment["agent_type"] in config.get("agents", {}):
            raise RuntimeError(f"{assignment['agent_type']} has an explicit project agent configuration; refusing to shadow it")
    first_table = re.search(r"(?m)^[ \t]*\[", config_text)
    boundary = first_table.start() if first_table else len(config_text)
    root_config, tables = config_text[:boundary], config_text[boundary:]
    if "web_search" in config:
        pattern = r'(?m)^([ \t]*(?:web_search|"web_search")\s*=\s*)[^\n]*$'
        root_config, count = re.subn(pattern, r'\g<1>"disabled"', root_config)
        if count != 1:
            raise RuntimeError("Cannot safely update this project's web_search configuration")
    else:
        root_config = 'web_search = "disabled"\n' + root_config
    config_text = root_config + tables
    if tomllib.loads(config_text) != {**config, "web_search": "disabled"}:
        raise RuntimeError("Updating web_search would change unrelated project settings")
    guidance_path = target / "AGENTS.md"
    guidance = guidance_path.read_text() if guidance_path.exists() else "# Project instructions\n"
    guidance = without_legacy_guidance(guidance)
    guidance = managed_guidance(guidance, "research", routing_context("codex"))
    # Migrate the former always-loaded explanation policy to an on-demand skill.
    guidance = managed_guidance(guidance, "explanations", None)
    skill = target / ".agents" / "skills" / "swissknife-explain" / "SKILL.md"
    skill_text = (ROOT / "plugin" / "skills" / "swissknife-explain" / "SKILL.md").read_text()
    explain_managed = skill.exists() and "<!-- Managed by Swissknife. -->" in skill.read_text()
    shared_managed = [name for name in SHARED_SKILLS
                      if any((target / ".agents" / "skills" / name / marker).exists()
                             for marker in (SKILL_MARKER, LEGACY_SKILL_MARKER))]
    if not plugin_hooks:
        if skill.exists() and not explain_managed:
            raise RuntimeError("swissknife-explain already exists and is not managed by Swissknife")
        for name in SHARED_SKILLS:
            if (target / ".agents" / "skills" / name).exists() and name not in shared_managed:
                raise RuntimeError(f"{name} already exists and is not managed by Swissknife")
    hooks_path = target / ".codex" / "hooks.json"
    hooks = json.loads(hooks_path.read_text()) if hooks_path.exists() else {"hooks": {}}
    for event, groups in list(hooks.get("hooks", {}).items()):
        kept = []
        for group in groups:
            handlers = [handler for handler in group.get("hooks", []) if
                        not owned_hook(handler.get("command", ""), recorded,
                                      handler.get("statusMessage", ""))]
            if handlers:
                kept.append({**group, "hooks": handlers})
        if kept:
            hooks["hooks"][event] = kept
        else:
            hooks["hooks"].pop(event)
    if plugin_hooks:
        availability["hooks"] = "plugin"
        availability["hook_commands"] = []
    else:
        hooks.setdefault("hooks", {}).setdefault("UserPromptSubmit", []).append({"hooks": [{
            "type": "command", "command": codex_prompt_command(), "timeout": 10,
            "statusMessage": "Swissknife (launcher): prompt routing",
        }]})
        hooks["hooks"].setdefault("Stop", []).append({"hooks": [{
            "type": "command", "command": codex_stop_command(), "timeout": 135,
            "statusMessage": "Swissknife (launcher): acceptance check",
        }]})
        availability["hooks"] = "project"
        availability["hook_commands"] = [codex_prompt_command(), codex_stop_command()]
    for path in legacy_paths:
        path.unlink(missing_ok=True)
    for folder in legacy_folders:
        shutil.rmtree(folder)
    for path, agent_text in agents.items():
        if agent_text is None:
            path.unlink(missing_ok=True)
        else:
            atomic_write(path, agent_text)
    atomic_write(availability_path, json.dumps(availability, indent=2) + "\n")
    atomic_write(config_path, config_text)
    if plugin_hooks:
        # Only the copies this launcher made go; anything else under those names stays.
        if explain_managed:
            shutil.rmtree(skill.parent)
        for name in shared_managed:
            shutil.rmtree(target / ".agents" / "skills" / name)
    else:
        atomic_write(skill, skill_text)
        for name in SHARED_SKILLS:
            copy_skill(ROOT / "plugin" / "skills" / name, target / ".agents" / "skills" / name)
    # Native roles bind models; hooks route prompts and run opt-in acceptance.
    if plugin_hooks and not hooks.get("hooks") and set(hooks) <= {"hooks"}:
        # Nothing but the launcher's own hooks was there.
        hooks_path.unlink(missing_ok=True)
    else:
        atomic_write(hooks_path, json.dumps(hooks, indent=2) + "\n")
    atomic_write(guidance_path, guidance)
    untrusted = [hook["eventName"] for hook in plugin_hooks
                 if hook.get("enabled") and hook.get("trustStatus") != "trusted"]
    if untrusted:
        print("swissknife: the plugin's hooks are waiting for approval (" + ", ".join(untrusted)
              + "); approve them with /hooks or python3 tools/update.py codex", file=sys.stderr)
    return model


def copy_skill(source: Path, destination: Path) -> None:
    """Replace a managed skill folder with a fresh copy; the marker records the source."""
    staging = destination.with_name(destination.name + ".swissknife-new")
    if staging.exists():
        shutil.rmtree(staging)
    shutil.copytree(source, staging, ignore=shutil.ignore_patterns("__pycache__"))
    (staging / SKILL_MARKER).write_text(f"Managed by Swissknife. Source: {source}\n")
    if destination.exists():
        shutil.rmtree(destination)
    staging.rename(destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runtime", choices=["claude", "codex"])
    parser.add_argument("--cwd", type=Path, default=Path.cwd())
    parser.add_argument("--prepare-only", action="store_true",
                        help="Configure native roles and skills without starting a model session")
    parser.add_argument("--cli", help="Use an explicit CLI executable for local integration checks")
    options, extra = parser.parse_known_args()
    if extra[:1] == ["--"]:
        extra = extra[1:]
    target = options.cwd.resolve()
    if not target.is_dir():
        parser.error("cwd must be an existing directory")
    package = "@anthropic-ai/claude-code" if options.runtime == "claude" else "@openai/codex"
    command = [options.cli] if options.cli else ["npx", "--yes", package + "@latest"]
    try:
        if options.runtime == "codex":
            # The user explicitly launches this integration for this directory.
            # Scope project trust to this invocation, preserving user config.
            command += ["-c", 'projects={' + json.dumps(str(target)) + '={trust_level="trusted"}}']
            model = prepare_codex(target, command)
            print(f"swissknife researcher: {model}", file=sys.stderr)
            availability = json.loads((target / ".codex" / "swissknife-design-routing.json").read_text())
            for key, entry in availability["roles"].items():
                if key != "collect":
                    detail = entry.get("reason", entry["model"])
                    print(f"swissknife {entry['agent_type']}: {entry['status']} ({detail})", file=sys.stderr)
        else:
            if any(os.environ.get(key) for key in (
                "ANTHROPIC_DEFAULT_HAIKU_MODEL", "CLAUDE_CODE_SUBAGENT_MODEL",
                "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY",
                "ANTHROPIC_BASE_URL",
            )):
                raise RuntimeError("Remove Claude model/provider overrides before using native Haiku latest")
            extra = ["--plugin-dir", str(ROOT / "plugin"), *extra]
        if options.prepare_only:
            print("Native routing configured; no model session started.")
            return 0
        if options.runtime == "codex" and availability.get("hooks") != "plugin":
            command += codex_hook_trust(command, target)
        os.chdir(target)
        os.execvp(command[0], [*command, *extra])
    except (OSError, RuntimeError, ValueError) as error:
        # Metadata errors never trigger a parent-model fallback.
        print(f"swissknife: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
