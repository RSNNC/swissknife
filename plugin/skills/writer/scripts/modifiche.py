#!/usr/bin/env python3
"""Describe how a revision changed an author's text, word by word.

Descriptive only: there is no safe threshold. Changes that touch negations or
numbers are flagged, because one such word can reverse a sentence.
"""
import argparse
import difflib
import json
import re
import sys
from pathlib import Path

NEGATIONS = {"non", "no", "né", "mai", "nessuno", "nessuna", "niente", "nulla", "senza",
             "not", "no", "never", "none", "nor", "without", "n't"}


def tokens(text):
    return re.findall(r"\w+(?:'\w+)?|[^\w\s]", text)


def describe(original, revised):
    a, b = tokens(original), tokens(revised)
    matcher = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    changes, inserted, deleted = [], 0, 0
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            continue
        before, after = a[i1:i2], b[j1:j2]
        deleted += len(before)
        inserted += len(after)
        touched = {w.lower() for w in before + after}
        flags = []
        if touched & NEGATIONS:
            flags.append("negation")
        if any(re.search(r"\d", w) for w in before + after):
            flags.append("number")
        changes.append({"kind": tag, "before": " ".join(before), "after": " ".join(after),
                        "context": " ".join(a[max(i1 - 6, 0):i1]), "flags": flags})
    words = max(sum(1 for t in a if re.match(r"\w", t)), 1)
    return {"original_words": words, "deleted_tokens": deleted, "inserted_tokens": inserted,
            "share_changed": round((deleted + inserted) / (2 * max(len(a), 1)), 3),
            "similarity": round(matcher.ratio(), 3), "changes": changes}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("original", type=Path)
    parser.add_argument("revised", type=Path)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    try:
        result = describe(args.original.read_text(encoding="utf-8"), args.revised.read_text(encoding="utf-8"))
    except OSError as error:
        print(f"cannot read: {error}", file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    print(f"{result['original_words']} words in the original; about {round(100 * result['share_changed'])}% of "
          f"tokens changed; similarity {result['similarity']}.")
    for change in result["changes"]:
        flag = f" [{', '.join(change['flags'])}]" if change["flags"] else ""
        print(f"- {change['kind']}{flag}: «{change['before']}» → «{change['after']}» (after: …{change['context']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
