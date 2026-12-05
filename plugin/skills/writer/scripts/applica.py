#!/usr/bin/env python3
"""Apply the editor's local interventions to a text, refusing anything that is not local.

An intervention is applied only if its passage occurs exactly once, does not overlap another applied
passage, and its replacement adds at most --margine words to the passage. Everything refused is reported.
"""
import argparse
import json
import sys
from pathlib import Path


def apply(text, interventions, margin=3):
    applied, refused, spans = [], [], []
    for item in interventions:
        passage = item.get("passage", "")
        replacement = item.get("replacement", "")
        if not passage:
            refused.append({**item, "why": "empty passage"}); continue
        count = text.count(passage)
        if count != 1:
            refused.append({**item, "why": f"passage found {count} times"}); continue
        start = text.index(passage); end = start + len(passage)
        if any(start < e and s < end for s, e in spans):
            refused.append({**item, "why": "overlaps another intervention"}); continue
        if len(replacement.split()) > len(passage.split()) + margin:
            refused.append({**item, "why": "replacement longer than the passage: not a local change"}); continue
        spans.append((start, end)); applied.append({**item, "_start": start, "_end": end})
    out = text
    for item in sorted(applied, key=lambda x: -x["_start"]):
        out = out[:item["_start"]] + item.get("replacement", "") + out[item["_end"]:]
    for item in applied:
        item.pop("_start"); item.pop("_end")
    return out, applied, refused


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("text", type=Path)
    parser.add_argument("interventions", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--margine", type=int, default=3)
    args = parser.parse_args(argv)
    try:
        text = args.text.read_text(encoding="utf-8")
        data = json.loads(args.interventions.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        print(f"cannot read: {error}", file=sys.stderr)
        return 2
    if isinstance(data, dict):
        data = data.get("interventions", [])
    out, applied, refused = apply(text, data, args.margine)
    args.out.write_text(out, encoding="utf-8")
    print(f"applied {len(applied)}, refused {len(refused)} -> {args.out}")
    for item in refused:
        print(f"- refused ({item['why']}): «{item.get('passage', '')[:80]}»")
    return 0


if __name__ == "__main__":
    sys.exit(main())
