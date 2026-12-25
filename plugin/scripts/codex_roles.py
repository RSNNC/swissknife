#!/usr/bin/env python3
"""Codex roles of Swissknife, each on the newest model of its family.

A Codex plugin cannot ship agent roles, so they are files. The plugin's SessionStart hook keeps
them in CODEX_HOME/agents for whoever runs `codex` directly; the launcher prepares them in a
project. Codex lists roles before SessionStart hooks run, but reads each file again at every
spawn: a new model applies to the current session, a role that did not exist from the next one.
"""
import json
import os
import re
import sys
import tempfile
from pathlib import Path

from research_models import latest_model, model_catalog

PLUGIN = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PLUGIN / "skills" / "design-system-generator" / "scripts"))
from instradamento import profile

MARKER = "# Managed by Swissknife."
# Roles that must follow the session's own model (writer decision, 5/12/2026): no model is
# fixed in their definition; the coordinator passes its own model when it spawns them.
SESSION_ROLES = ("writer", "editor")


def atomic_write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent,
                                     delete=False) as file:
        file.write(content)
        temporary = file.name
    os.replace(temporary, path)


def managed(path):
    return path.read_text(encoding="utf-8").startswith(MARKER)


def render(template, source, **values):
    text = (PLUGIN / "agents" / f"{source}.md").read_text(encoding="utf-8")
    values["INSTRUCTIONS"] = json.dumps(text.split("---", 2)[2].strip(), ensure_ascii=False)
    values["DESCRIPTION"] = json.dumps(re.search(r"(?m)^description: (.+)$", text)[1], ensure_ascii=False)
    result = (PLUGIN / "scripts" / "codex-agents" / template).read_text(encoding="utf-8")
    # One pass: the instructions are inserted as they are, never scanned for placeholders.
    return re.sub(r"__([A-Z_]+)__", lambda match: values[match[1]], result)


def render_roles(folder, catalog, *, strict=True):
    """Files to write (None: remove) and the status of each role, never on another family or effort.

    strict (launcher) stops on a foreign definition or without the research model; otherwise
    (hook) the foreign definition is left alone and the role is reported.
    """
    files, statuses = {}, {}
    for key, assignment in profile("codex")["roles"].items():
        name = assignment["agent_type"]
        path = folder / f"{name}.toml"
        if path.exists() and not managed(path):
            if strict:
                raise RuntimeError(f"{name} already exists and is not managed by Swissknife")
            statuses[key] = {"agent_type": name, "model": assignment["model"], "status": "foreign"}
            continue
        # "latest-<family>" follows the catalog; any other value is an exact model.
        model = assignment["model"]
        if model.startswith("latest-"):
            try:
                model = latest_model(catalog, model.removeprefix("latest-"))
            except RuntimeError:
                if strict and key == "collect":
                    raise
        info = next((item for item in catalog if item.get("model") == model and not item.get("hidden")), None)
        effort = (info or {}).get("defaultReasoningEffort") if key == "collect" else assignment["effort"]
        supported = {item.get("reasoningEffort") for item in (info or {}).get("supportedReasoningEfforts", [])}
        status = {"agent_type": name, "model": model, "model_reasoning_effort": effort}
        if info is None or not effort or effort not in supported:
            if strict and key == "collect":
                raise RuntimeError("The Luna catalog has no supported default reasoning effort")
            reason = "model not exposed by the native catalog" if info is None else "reasoning effort not supported by the native catalog"
            statuses[key] = {**status, "status": "unavailable", "reason": reason}
            # Remove a stale *managed* definition: it must not advertise an unavailable model.
            files[path] = None
            continue
        template = "swissknife_research.toml.in" if key == "collect" else "swissknife_design.toml.in"
        files[path] = render(template, assignment["source"], NAME=name, MODEL=model, REASONING_EFFORT=effort)
        statuses[key] = {**status, "status": "prepared"}
    for source in SESSION_ROLES:
        name = f"swissknife_{source}"
        path = folder / f"{name}.toml"
        if path.exists() and not managed(path):
            if strict:
                raise RuntimeError(f"{name} already exists and is not managed by Swissknife")
            statuses[source] = {"agent_type": name, "model": "session", "status": "foreign"}
            continue
        files[path] = render("swissknife_session.toml.in", source, NAME=name)
        statuses[source] = {"agent_type": name, "model": "session", "status": "prepared"}
    return files, statuses


def codex_home():
    return Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex")


def cached_catalog(home):
    """The catalog Codex refreshes when a session starts, in the shape of model/list."""
    try:
        models = json.loads((home / "models_cache.json").read_text(encoding="utf-8"))["models"]
        return [{"model": item["slug"], "hidden": item.get("visibility") != "list",
                 "defaultReasoningEffort": item.get("default_reasoning_level"),
                 "supportedReasoningEfforts": [{"reasoningEffort": level["effort"]}
                                               for level in item.get("supported_reasoning_levels") or []]}
                for item in models] or None
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None


def project_folder(cwd, home):
    """The nearest project's role folder, where the launcher's copies win over the user's."""
    if not cwd:
        return None
    for parent in (Path(cwd), *Path(cwd).parents):
        folder = parent / ".codex" / "agents"
        if folder.is_dir():
            return None if folder.resolve() == (home / "agents").resolve() else folder
    return None


def write_changes(files):
    """Write what differs; return the names of the roles that did not exist."""
    added = []
    for path, text in files.items():
        if text is None:
            path.unlink(missing_ok=True)
        elif not path.exists():
            atomic_write(path, text)
            added.append(path.stem)
        elif path.read_text(encoding="utf-8") != text:
            atomic_write(path, text)
    return added


def refresh(cwd=None):
    """SessionStart in Codex: keep the user's roles current. Return (context, message), or None."""
    home = codex_home()
    catalog = cached_catalog(home)
    if catalog is None:
        # No cache, as with some API-key setups: ask the CLI, within the hook's own timeout.
        try:
            catalog = model_catalog(["codex"], timeout=6)
        except (OSError, RuntimeError, ValueError, KeyError) as error:
            note = f"Swissknife could not read the Codex model catalog ({error}); its roles were left as they are."
            return "[swissknife roles] " + note, note
    folder = home / "agents"
    files, statuses = render_roles(folder, catalog, strict=False)
    try:
        config = (home / "config.toml").read_text(encoding="utf-8")
    except OSError:
        config = ""
    # A role the user declares in config.toml stays theirs: a second definition would clash.
    files = {path: text for path, text in files.items()
             if not re.search(rf'(?m)^\s*\[\s*agents\s*\.\s*"?{re.escape(path.stem)}"?\s*[\].]', config)}
    project = project_folder(cwd, home)
    usable = set()
    if project:
        copies = {project / path.name: text for path, text in
                  render_roles(project, catalog, strict=False)[0].items() if (project / path.name).exists()}
        usable = {path.stem for path in copies}
        write_changes(copies)
    added = [name for name in write_changes(files) if name not in usable]
    context, message = [], []
    if added:
        context.append("These roles were installed just now and this session cannot spawn them yet: "
                       + ", ".join(added) + ". When a task needs one, say that a new Codex session is needed.")
        message.append("Swissknife installed its Codex roles: open a new session to use them.")
    missing = [f"{entry['agent_type']} ({entry['model']}: {entry['reason']})"
               for entry in statuses.values() if entry["status"] == "unavailable"]
    if missing:
        context.append("Unavailable roles, report them without substitution: " + "; ".join(missing) + ".")
        message.append("Swissknife roles unavailable: " + "; ".join(missing) + ".")
    return ("[swissknife roles] " + " ".join(context), " ".join(message)) if context else None
