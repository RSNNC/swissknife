#!/usr/bin/env python3
"""Compare the checkable facts of a new or rewritten text with its sources, and look for leaks from style samples.

  fatti.py TEXT --source FILE [--source FILE ...] [--sample FILE ...] [--json]

Facts here are numbers, links, e-mail addresses and names (capitalised words inside a sentence). It lists:
- missing: in the sources, not in the text (may be a right cut: read it);
- added: in the text, not in the sources (an invention, or a fact whose source was not given);
- from the sample: in the text and in a style sample but not in the sources: the sample gives style, never facts;
- copied from the sample: six or more words in a row taken from a sample and absent from the sources.
It does not see facts said in plain words ("opens to everyone") and lists 14 as missing when the text says
"fourteen": those need a reader. Places to look, not a score.
"""
import argparse
import json
import re
import sys
from pathlib import Path

RUN = 6
LINK = r"https?://[^\s<>()\"'`\]]+|[\w.+-]+@[\w-]+\.[\w.]+"
NUMBER = r"\d+(?:[.,:/]\d+)*"


def words(text):
    return [w.lower() for w in re.findall(r"[^\W_]+(?:['’][^\W_]+)?", text)]


def facts(text):
    """Key -> how it is written in the text."""
    found = {}
    for m in re.finditer(LINK, text):
        found[m.group(0).rstrip(".,;:/").lower()] = m.group(0).rstrip(".,;:")
    rest = re.sub(LINK, lambda m: " x" + m.group(0)[len(m.group(0).rstrip(".,;:")):], text)  # keep the full stop
    rest = re.sub(r"(?m)^\s*\d+[.)]\s+", "", rest)  # list numbering is not a fact
    for m in re.finditer(NUMBER, rest):
        found[m.group(0)] = m.group(0)
    for line in rest.splitlines():
        line = re.sub(r"^[\s>#*+-]+", "", line)
        for m in re.finditer(r"[^\W\d_][\w]*(?:[-.][^\W_]\w*)*", line):
            word = m.group(0)
            before = line[:m.start()].rstrip(" \"'“«*_`([")
            inside = bool(before) and before[-1] not in ".!?:…"
            if (inside and word[0].isupper() and len(word) > 1) or re.search(r"[a-zà-ù][A-Z]|^[A-Z]{2,}", word):
                found[word.lower()] = word
    return found


def runs(tokens, n=RUN):
    return {tuple(tokens[i:i + n]) for i in range(len(tokens) - n + 1)}


def copied(text, sources, samples):
    tokens, known = words(text), set().union(*[runs(words(s)) for s in sources])
    taken = set().union(*[runs(words(s)) for s in samples]) - known if samples else set()
    out, i = [], 0
    while i <= len(tokens) - RUN:
        if tuple(tokens[i:i + RUN]) in taken:
            j = i + RUN
            while j < len(tokens) and tuple(tokens[j - RUN + 1:j + 1]) in taken:
                j += 1
            out.append(" ".join(tokens[i:j]))
            i = j
        else:
            i += 1
    return out


def compare(text, sources, samples=()):
    have, source = facts(text), {}
    for s in sources:
        source.update(facts(s))
    plain_text, plain_source = set(words(text)), set().union(*[set(words(s)) for s in sources])
    sample_facts, sample_words = {}, set()
    for s in samples:
        sample_facts.update(facts(s))
        sample_words |= set(words(s))
    missing = [v for k, v in source.items() if k not in have and k not in plain_text]
    extra = {k: v for k, v in have.items() if k not in source and k not in plain_source}
    leaked = [v for k, v in extra.items() if k in sample_facts or k in sample_words]
    return {"missing": missing, "added": [v for v in extra.values() if v not in leaked],
            "from_sample": leaked, "copied_from_sample": copied(text, sources, samples)}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("text", type=Path)
    parser.add_argument("--source", type=Path, action="append", required=True)
    parser.add_argument("--sample", type=Path, action="append", default=[])
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    try:
        read = [p.read_text(encoding="utf-8") for p in (args.text, *args.source, *args.sample)]
    except (OSError, UnicodeDecodeError) as error:
        print(f"cannot read: {error}", file=sys.stderr)
        return 2
    n = 1 + len(args.source)
    result = compare(read[0], read[1:n], read[n:])
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    for key, label in (("missing", "in the sources, not in the text"), ("added", "in the text, not in the sources"),
                       ("from_sample", "FROM THE STYLE SAMPLE, not in the sources"),
                       ("copied_from_sample", "COPIED FROM THE STYLE SAMPLE")):
        print(f"{label}: " + ("; ".join(result[key]) or "none"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
