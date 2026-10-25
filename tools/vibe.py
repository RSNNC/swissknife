#!/usr/bin/env python3
"""Launch the current native CLI with mandatory research delegation."""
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
from research_models import latest_luna, model_catalog, metadata_session
from research_policy import routing_context

MARKER = "# Managed by VIBE NEXT."
# Whole skill folders copied into each Codex project, refreshed at every launch.
SHARED_SKILLS = ("design-system-generator",)
SKILL_MARKER = ".managed-by-vibe-next"


def codex_prompt_command():
    return shlex.join([sys.executable, str(ROOT / "plugin" / "scripts" / "research_policy.py"),
                       "--runtime", "codex", "--event", "prompt"])


def codex_stop_command():
    return shlex.join([sys.executable, str(ROOT / "plugin" / "scripts" / "done_gate.py"),
                       "--runtime", "codex"])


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
                raise RuntimeError("A VIBE hook is missing or disabled; no session started")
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
    start = f"<!-- vibe-next {name} start -->"
    end = f"<!-- vibe-next {name} end -->"
    if start in guidance:
        if end not in guidance:
            raise RuntimeError(f"Incomplete existing VIBE NEXT {name} guidance block")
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


def prepare_codex(target, command):
    catalog = model_catalog(command, cwd=target)
    model = latest_luna(catalog)
    model_info = next(item for item in catalog if item.get("model") == model)
    effort = model_info.get("defaultReasoningEffort")
    supported = {item.get("reasoningEffort") for item in model_info.get("supportedReasoningEfforts", [])}
    if effort not in supported:
        raise RuntimeError("The Luna catalog has no supported default reasoning effort")
    agent = target / ".codex" / "agents" / "vibe_research.toml"
    if agent.exists() and not agent.read_text().startswith(MARKER):
        raise RuntimeError("vibe_research already exists and is not managed by VIBE NEXT")
    # Project defaults are inherited; the research role explicitly enables web
    # search in its own configuration. A CLI-wide override would affect children.
    config_path = target / ".codex" / "config.toml"
    config_text = config_path.read_text() if config_path.exists() else ""
    import tomllib
    config = tomllib.loads(config_text)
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
    guidance = managed_guidance(guidance, "research", routing_context("codex"))
    # Migrate the former always-loaded explanation policy to an on-demand skill.
    guidance = managed_guidance(guidance, "explanations", None)
    skill = target / ".agents" / "skills" / "vibe-explain" / "SKILL.md"
    skill_text = (ROOT / "plugin" / "skills" / "vibe-explain" / "SKILL.md").read_text()
    if skill.exists() and "<!-- Managed by VIBE NEXT. -->" not in skill.read_text():
        raise RuntimeError("vibe-explain already exists and is not managed by VIBE NEXT")
    for name in SHARED_SKILLS:
        folder = target / ".agents" / "skills" / name
        if folder.exists() and not (folder / SKILL_MARKER).exists():
            raise RuntimeError(f"{name} already exists and is not managed by VIBE NEXT")
    hooks_path = target / ".codex" / "hooks.json"
    hooks = json.loads(hooks_path.read_text()) if hooks_path.exists() else {"hooks": {}}
    scripts = [str(ROOT / "plugin" / "scripts" / name)
               for name in ("research_policy.py", "done_gate.py")]
    for event, groups in list(hooks.get("hooks", {}).items()):
        kept = []
        for group in groups:
            handlers = [handler for handler in group.get("hooks", []) if
                        not any(script in handler.get("command", "") for script in scripts)]
            if handlers:
                kept.append({**group, "hooks": handlers})
        if kept:
            hooks["hooks"][event] = kept
        else:
            hooks["hooks"].pop(event)
    hooks.setdefault("hooks", {}).setdefault("UserPromptSubmit", []).append({"hooks": [{
        "type": "command", "command": codex_prompt_command(), "timeout": 10,
    }]})
    hooks["hooks"].setdefault("Stop", []).append({"hooks": [{
        "type": "command", "command": codex_stop_command(), "timeout": 135,
    }]})
    template = (ROOT / "codex" / "agents" / "vibe_research.toml.in").read_text()
    instructions = (ROOT / "plugin" / "agents" / "research.md").read_text().split("---", 2)[2].strip()
    agent_text = template.replace("__LATEST_LUNA__", model).replace(
        "__REASONING_EFFORT__", effort).replace(
        "__RESEARCH_INSTRUCTIONS__", json.dumps(instructions, ensure_ascii=False))
    tomllib.loads(agent_text)
    atomic_write(agent, agent_text)
    atomic_write(config_path, config_text)
    atomic_write(skill, skill_text)
    for name in SHARED_SKILLS:
        copy_skill(ROOT / "plugin" / "skills" / name, target / ".agents" / "skills" / name)
    # Native roles protect Luna; hooks route prompts and run opt-in acceptance.
    atomic_write(hooks_path, json.dumps(hooks, indent=2) + "\n")
    atomic_write(guidance_path, guidance)
    return model


def copy_skill(source: Path, destination: Path) -> None:
    """Replace a managed skill folder with a fresh copy; the marker records the source."""
    staging = destination.with_name(destination.name + ".vibe-next-new")
    if staging.exists():
        shutil.rmtree(staging)
    shutil.copytree(source, staging, ignore=shutil.ignore_patterns("__pycache__"))
    (staging / SKILL_MARKER).write_text(f"Managed by VIBE NEXT. Source: {source}\n")
    if destination.exists():
        shutil.rmtree(destination)
    staging.rename(destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runtime", choices=["claude", "codex"])
    parser.add_argument("--cwd", type=Path, default=Path.cwd())
    parser.add_argument("--prepare-only", action="store_true",
                        help="Configure research without starting a model session")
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
            print(f"vibe-next researcher: {model}", file=sys.stderr)
        else:
            if any(os.environ.get(key) for key in (
                "ANTHROPIC_DEFAULT_HAIKU_MODEL", "CLAUDE_CODE_SUBAGENT_MODEL",
                "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY",
                "ANTHROPIC_BASE_URL",
            )):
                raise RuntimeError("Remove Claude model/provider overrides before using native Haiku latest")
            extra = ["--plugin-dir", str(ROOT / "plugin"), *extra]
        if options.prepare_only:
            print("Research configured; no model session started.")
            return 0
        if options.runtime == "codex":
            command += codex_hook_trust(command, target)
        os.chdir(target)
        os.execvp(command[0], [*command, *extra])
    except (OSError, RuntimeError, ValueError) as error:
        # Metadata errors never trigger a parent-model fallback.
        print(f"vibe-next: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
