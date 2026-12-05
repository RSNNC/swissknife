#!/usr/bin/env python3
"""Show project Git state; fetch only on explicit --fetch. Never pulls or prompts."""
import argparse
import subprocess
import sys
from pathlib import Path


def git(cwd, *args):
    return subprocess.run(["git", "-C", str(cwd), *args], capture_output=True,
                          text=True, timeout=30)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cwd", type=Path, default=Path.cwd())
    parser.add_argument("--fetch", action="store_true", help="Refresh origin refs before reporting")
    options = parser.parse_args()
    cwd = options.cwd.resolve()
    try:
        inside = git(cwd, "rev-parse", "--is-inside-work-tree")
        if inside.returncode or inside.stdout.strip() != "true":
            raise RuntimeError("The directory is not a Git working tree")
        if options.fetch:
            fetched = git(cwd, "fetch", "origin")
            if fetched.returncode:
                raise RuntimeError("Fetch failed: " + fetched.stderr.strip())
        branch = git(cwd, "symbolic-ref", "--quiet", "--short", "HEAD")
        status = git(cwd, "status", "--porcelain")
        if status.returncode:
            raise RuntimeError("Cannot read working-tree status: " + status.stderr.strip())
        upstream = git(cwd, "rev-parse", "--abbrev-ref", "@{upstream}")
        print("Branch:", branch.stdout.strip() if branch.returncode == 0 else "detached HEAD")
        print("Working tree:", "modified" if status.stdout else "clean")
        if upstream.returncode:
            print("Upstream: not configured")
        else:
            counts = git(cwd, "rev-list", "--left-right", "--count", "HEAD...@{upstream}")
            if counts.returncode:
                raise RuntimeError("Cannot compare the upstream: " + counts.stderr.strip())
            ahead, behind = counts.stdout.split()
            print(f"Upstream: {upstream.stdout.strip()} (ahead {ahead}, behind {behind})")
        if not options.fetch:
            print("Remote refs are local; use --fetch to refresh them.")
        return 0
    except (OSError, RuntimeError, subprocess.TimeoutExpired) as error:
        print(f"swissknife Git status: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
