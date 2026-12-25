#!/usr/bin/env python3
"""Prepare, validate and publish a versioned Swissknife release."""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = "plugin/.claude-plugin/plugin.json"
# lumo-cli reads this one instead of the Claude manifest.
LUMO = "plugin/.lumo-plugin/plugin.json"
MARKETPLACE = ".claude-plugin/marketplace.json"
REPOSITORY = "RSNNC/swissknife"
RUNTIME_PATHS = ["plugin", "codex", "tools/swissknife.py", "tools/update.py", MARKETPLACE]


def run(*args, cwd=ROOT, check=True):
    return subprocess.run(args, cwd=cwd, text=True, capture_output=True, check=check)


def semver(value):
    if not isinstance(value, str) or not re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", value):
        raise ValueError(f"Expected a stable semantic version, got {value!r}")
    return tuple(map(int, value.split(".")))


def manifests(root=ROOT):
    plugin = json.loads((root / PLUGIN).read_text())
    marketplace = json.loads((root / MARKETPLACE).read_text())
    entries = [entry for entry in marketplace["plugins"] if entry.get("name") == "swissknife"]
    if len(entries) != 1 or plugin.get("name") != "swissknife":
        raise ValueError("Expected exactly one swissknife plugin and marketplace entry")
    version = plugin.get("version")
    semver(version)
    if entries[0].get("version") != version:
        raise ValueError("Plugin and marketplace versions differ")
    if (root / LUMO).exists() and json.loads((root / LUMO).read_text()).get("version") != version:
        raise ValueError("Plugin and lumo-cli manifest versions differ")
    return version, plugin, marketplace, entries[0]


def prepare(version, notes, root=ROOT):
    current, plugin, marketplace, entry = manifests(root)
    if semver(version) <= semver(current):
        raise ValueError(f"New version must be greater than {current}")
    body = notes.read_text(encoding="utf-8").strip()
    if not body:
        raise ValueError("Release notes must not be empty")
    plugin["version"] = entry["version"] = version
    destination = root / "docs" / "releases" / f"v{version}.md"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(body + "\n", encoding="utf-8")
    written = [(PLUGIN, plugin), (MARKETPLACE, marketplace)]
    if (root / LUMO).exists():
        written.append((LUMO, {**json.loads((root / LUMO).read_text()), "version": version}))
    for path, value in written:
        (root / path).write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return version


def validate(root=ROOT, before=None):
    version, *_ = manifests(root)
    notes = root / "docs" / "releases" / f"v{version}.md"
    if not notes.is_file() or not notes.read_text().strip():
        raise ValueError(f"Missing release notes: {notes.relative_to(root)}")
    if before and before != "0" * 40:
        if not re.fullmatch(r"[0-9a-f]{40}", before):
            raise ValueError("Invalid previous commit")
        previous = json.loads(run("git", "show", f"{before}:{PLUGIN}", cwd=root).stdout)["version"]
        if semver(version) < semver(previous):
            raise ValueError("Release versions cannot decrease")
        changed = run("git", "diff", "--name-only", before, "HEAD", "--", *RUNTIME_PATHS, cwd=root).stdout.strip()
        if changed and version == previous:
            raise ValueError("Runtime changes require a version bump in both manifests and release notes")
    return version


def publish(root=ROOT):
    version = validate(root)
    tag = f"v{version}"
    head = run("git", "rev-parse", "HEAD", cwd=root).stdout.strip()
    if run("git", "status", "--porcelain", "--untracked-files=no", cwd=root).stdout.strip():
        raise ValueError("Publish from a clean tracked tree (CI checkout)")
    # Fetching tags is explicit release work; never rewrite an existing tag.
    run("git", "fetch", "origin", "--tags", cwd=root)
    tagged = run("git", "rev-parse", "--verify", f"refs/tags/{tag}^{{commit}}", cwd=root, check=False)
    if tagged.returncode == 0:
        commit = tagged.stdout.strip()
        differences = run("git", "diff", "--name-only", commit, head, "--", *RUNTIME_PATHS,
                          f"docs/releases/{tag}.md", cwd=root).stdout.strip()
        if differences:
            raise ValueError(f"{tag} already identifies different release content; bump the version")
    else:
        commit = head
        run("git", "tag", "-a", tag, "-m", f"Swissknife {version}", commit, cwd=root)
        run("git", "push", "origin", f"refs/tags/{tag}", cwd=root)
    existing = run("gh", "release", "view", tag, "--repo", REPOSITORY,
                   "--json", "url,isDraft,isPrerelease", cwd=root, check=False)
    if existing.returncode == 0:
        data = json.loads(existing.stdout)
        if data["isDraft"] or data["isPrerelease"]:
            raise ValueError(f"{tag} exists as a draft/prerelease; refusing to change it silently")
        run("git", "push", "origin", f"{commit}:refs/heads/stable", cwd=root)
        return data["url"]
    if "release not found" not in existing.stderr.lower() and "404" not in existing.stderr:
        raise RuntimeError(existing.stderr.strip() or "Cannot check existing GitHub release")
    url = run("gh", "release", "create", tag, "--repo", REPOSITORY, "--verify-tag",
              "--target", commit, "--title", f"Swissknife {version}",
              "--notes-file", str(root / "docs" / "releases" / f"{tag}.md"), cwd=root).stdout.strip()
    # Advance distribution only after publication; never force or roll it back.
    run("git", "push", "origin", f"{commit}:refs/heads/stable", cwd=root)
    return url


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    preparation = commands.add_parser("prepare")
    preparation.add_argument("version")
    preparation.add_argument("--notes", type=Path, required=True)
    validation = commands.add_parser("check")
    validation.add_argument("--before")
    commands.add_parser("publish")
    args = parser.parse_args()
    try:
        if args.command == "prepare":
            print(prepare(args.version, args.notes))
        elif args.command == "check":
            print(validate(before=args.before))
        else:
            print(publish())
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as error:
        print(f"swissknife release: {getattr(error, 'stderr', None) or error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
