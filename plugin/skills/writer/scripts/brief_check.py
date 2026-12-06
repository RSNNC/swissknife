#!/usr/bin/env python3
"""Report missing fields and unreadable sources in a writer brief.

It signals; it never blocks and never judges whether the content is enough.
Exit status is 0 unless the brief itself cannot be read.
"""
import argparse
import json
import re
import sys
from pathlib import Path

# Heading -> accepted spellings (English template, Italian aliases).
FIELDS = {
    "tone": ("tone", "tono", "tone of voice"),
    "genre": ("genre", "genere"),
    "language": ("language", "lingua"),
    "reader": ("reader", "lettore", "pubblico"),
    "goal": ("goal", "obiettivo", "scopo"),
    "position": ("position", "posizione"),
    "owner_words": ("owner's words", "owners words", "parole del proprietario"),
    "owner_answers": ("owner's answers", "owners answers", "risposte del proprietario"),
    "sources": ("sources", "fonti"),
    "facts": ("facts", "fatti"),
    "decisions": ("decisions taken", "decisioni prese"),
    "open_questions": ("open questions", "domande aperte"),
    "constraints": ("constraints", "vincoli"),
}
REQUIRED = ("tone", "genre", "language", "reader", "goal")
PLACEHOLDER = re.compile(r"^\s*(\(.*\)|…|\.\.\.|-|tbd|todo)\s*$", re.I)


def sections(text):
    found, current = {}, None
    for line in text.splitlines():
        match = re.match(r"^#{1,6}\s+(.+?)\s*$", line)
        if match:
            title = match.group(1).strip().lower().replace("’", "'")
            current = next((key for key, names in FIELDS.items() if title in names), None)
            if current:
                found.setdefault(current, [])
            continue
        if current:
            found[current].append(line)
    return {key: "\n".join(lines).strip() for key, lines in found.items()}


def meaningful(body):
    lines = [line for line in body.splitlines() if line.strip() and not PLACEHOLDER.match(line)]
    return bool(lines)


def check(text, base):
    parts = sections(text)
    report = {"missing": [], "empty": [], "unreadable_sources": [], "notes": []}
    for key in REQUIRED:
        if key not in parts:
            report["missing"].append(key)
        elif not meaningful(parts[key]):
            report["empty"].append(key)
    has_quote = bool(re.search(r"[\"“«].{3,}[\"”»]", parts.get("owner_words", "")))
    paths = re.findall(r"(?m)^\s*[-*]\s+(/[^\s—–]+(?:\s[^\s—–/][^\s—–]*)*?)(?=\s+[—–-]\s|\s*$)",
                       parts.get("sources", ""))
    if not has_quote and not paths:
        report["notes"].append("no quoted owner's words and no source paths: the draft can only paraphrase")
    for raw in paths:
        path = Path(raw) if Path(raw).is_absolute() else base / raw
        try:
            with open(path, "rb") as handle:
                handle.read(1)
        except OSError:
            report["unreadable_sources"].append(raw)
    facts = parts.get("facts", "")
    if facts and meaningful(facts) and not re.search(r"\d|[A-Z][a-z]+|\(", facts):
        report["notes"].append("facts carry no number, name or source")
    return report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("brief", type=Path)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    try:
        text = args.brief.read_text(encoding="utf-8")
    except OSError as error:
        print(f"cannot read brief: {error}", file=sys.stderr)
        return 2
    report = check(text, args.brief.parent)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0
    clean = not any(report.values())
    if clean:
        print("brief: all fields present, sources readable")
    for key in ("missing", "empty", "unreadable_sources", "notes"):
        for item in report[key]:
            print(f"{key.replace('_', ' ')}: {item}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
