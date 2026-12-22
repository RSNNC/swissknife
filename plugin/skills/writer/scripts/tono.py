#!/usr/bin/env python3
"""Read or save the tone of voice chosen for a project and genre, in PROJECT/.swissknife/writer.json.

  tono.py get PROJECT GENRE          prints the tone, or nothing and exit 1 if none was chosen
  tono.py set PROJECT GENRE TONE     saves it (colloquiale | diretto | sobrio)
  tono.py set PROJECT GENRE mio-stile --sample FILE [--sample FILE ...]
                                     the user's own style, taken from texts they wrote; get prints one
                                     "sample: PATH" line for each
"""
import argparse
import json
import re
import sys
from pathlib import Path

OWN = "mio-stile"
TONES = ("colloquiale", "diretto", "sobrio", OWN)
FEW_WORDS = 300  # our choice, not a measurement: below this a style is mostly guessed


def path(project):
    return Path(project) / ".swissknife" / "writer.json"


def load(project):
    try:
        return json.loads(path(project).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def get(project, genre):
    return load(project).get("tones", {}).get(genre.strip().lower())


def samples(project, genre):
    return [str(Path(project).resolve() / p) for p in load(project).get("samples", {}).get(genre.strip().lower(), [])]


def save(project, genre, tone, sample=()):
    if tone not in TONES:
        raise ValueError(f"tone must be one of {', '.join(TONES)}")
    if (tone == OWN) != bool(sample):
        raise ValueError(f"{OWN} needs at least one --sample, the other tones take none")
    files = [Path(p).expanduser().resolve() for p in sample]
    for file in files:
        file.read_text(encoding="utf-8")  # an unreadable sample stops here, not at the first draft
    data, key = load(project), genre.strip().lower()
    data.setdefault("tones", {})[key] = tone
    data.setdefault("samples", {}).pop(key, None)
    if files:
        root = Path(project).resolve()  # inside the project the path is relative, so it works on another machine
        data["samples"][key] = [str(f.relative_to(root) if f.is_relative_to(root) else f) for f in files]
    if not data["samples"]:
        del data["samples"]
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
    parser.add_argument("--sample", action="append", default=[], help="a text the user wrote, for mio-stile")
    args = parser.parse_args(argv)
    if args.action == "get":
        tone = get(args.project, args.genre)
        if tone:
            print(tone)
            for sample in samples(args.project, args.genre):
                print(f"sample: {sample}")
            return 0
        return 1
    if not args.tone:
        parser.error("set needs a tone")
    try:
        print(save(args.project, args.genre, args.tone, args.sample))
        count = sum(len(re.findall(r"\w+", Path(p).expanduser().read_text(encoding="utf-8"))) for p in args.sample)
        if args.sample and count < FEW_WORDS:
            print(f"few words in the samples ({count}, under {FEW_WORDS}): tell the user the style will be mostly guessed, "
                  "and ask for a longer text")
    except (ValueError, OSError) as error:
        print(error, file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
