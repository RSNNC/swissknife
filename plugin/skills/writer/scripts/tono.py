#!/usr/bin/env python3
"""Read or save the tone of voice chosen for a project and genre, in PROJECT/.swissknife/writer.json.

  tono.py get PROJECT GENRE          prints the tone, or nothing and exit 1 if none was chosen
  tono.py set PROJECT GENRE TONE     saves it (colloquiale | diretto | sobrio)
"""
import argparse
import json
import sys
from pathlib import Path

TONES = ("colloquiale", "diretto", "sobrio")


def path(project):
    return Path(project) / ".swissknife" / "writer.json"


def load(project):
    try:
        return json.loads(path(project).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def get(project, genre):
    return load(project).get("tones", {}).get(genre.strip().lower())


def save(project, genre, tone):
    if tone not in TONES:
        raise ValueError(f"tone must be one of {', '.join(TONES)}")
    data = load(project)
    data.setdefault("tones", {})[genre.strip().lower()] = tone
    target = path(project)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return target


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("action", choices=("get", "set"))
    parser.add_argument("project")
    parser.add_argument("genre")
    parser.add_argument("tone", nargs="?")
    args = parser.parse_args(argv)
    if args.action == "get":
        tone = get(args.project, args.genre)
        if tone:
            print(tone)
            return 0
        return 1
    if not args.tone:
        parser.error("set needs a tone")
    try:
        print(save(args.project, args.genre, args.tone))
    except (ValueError, OSError) as error:
        print(error, file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
