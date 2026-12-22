#!/usr/bin/env python3
"""How far a revised text moved from its original, with the measures of Abdulhai et al. (arXiv 2603.18161).

Always: word distance (Jensen-Shannon distance on lowercased whitespace tokens, as in the paper's code;
human revisions there sit around 0.2-0.3, claude-haiku at 0.476, gpt-5-mini at nearly triple; English essays, §4.4), length ratio, share of the
original's content words kept, pronouns and coordinating conjunctions per 100 words (closed lists).
If spaCy with it_core_news_* / en_core_web_* is installed: adjectives, nouns, pronouns, conjunctions by
part of speech. Descriptive only: there is no safe threshold.
"""
import argparse
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

PRONOUNS = {
    "it": {"io", "tu", "lui", "lei", "noi", "voi", "loro", "me", "te", "mi", "ti", "ci", "vi", "si", "lo", "la",
           "li", "le", "gli", "ne", "mio", "mia", "miei", "mie", "tuo", "tua", "tuoi", "tue", "nostro", "nostra",
           "nostri", "nostre", "vostro", "vostra", "suo", "sua", "suoi", "sue"},
    "en": {"i", "you", "he", "she", "we", "they", "me", "him", "her", "us", "them", "my", "your", "his", "our",
           "their", "mine", "yours", "ours", "theirs", "it", "its"},
}
CONJ = {"it": {"e", "ed", "o", "oppure", "ma", "né", "però", "eppure"}, "en": {"and", "or", "but", "nor", "yet"}}
STOP = {"it": {"il", "la", "che", "di", "e", "non", "per", "una", "sono", "con", "del", "della", "gli", "è"},
        "en": {"the", "and", "of", "to", "is", "that", "for", "with", "are", "this", "you", "it", "not"}}


def words(text):
    return re.findall(r"[^\W\d_]+(?:'[^\W\d_]+)?", text.lower())


def language(text):
    w = words(text)
    return max(STOP, key=lambda lang: sum(x in STOP[lang] for x in w))


def js_distance(a, b):
    t1, t2 = a.lower().split(), b.lower().split()
    c1, c2 = Counter(t1), Counter(t2)
    n1, n2 = max(len(t1), 1), max(len(t2), 1)
    total = 0.0
    for w in set(c1) | set(c2):
        p, q = c1[w] / n1, c2[w] / n2
        m = (p + q) / 2
        if p:
            total += p / 2 * math.log(p / m)
        if q:
            total += q / 2 * math.log(q / m)
    return math.sqrt(max(total, 0.0))


def rates(text, lang):
    w = words(text)
    n = max(len(w), 1)
    return {"pronouns_per_100": round(100 * sum(x in PRONOUNS[lang] for x in w) / n, 2),
            "conjunctions_per_100": round(100 * sum(x in CONJ[lang] for x in w) / n, 2)}


def pos_rates(text, lang):
    try:
        import spacy
    except ImportError:
        return None
    for name in (("it_core_news_md", "it_core_news_sm") if lang == "it" else ("en_core_web_md", "en_core_web_sm")):
        try:
            nlp = spacy.load(name, disable=["ner"])
            break
        except OSError:
            continue
    else:
        return None
    toks = [t for t in nlp(text) if not t.is_space and not t.is_punct]
    c = Counter(t.pos_ for t in toks)
    n = max(len(toks), 1)
    return {tag: round(100 * c[tag] / n, 2) for tag in ("ADJ", "NOUN", "PRON", "CCONJ", "VERB", "DET")}


def compare(original, revised, lang=None):
    lang = lang or language(original)
    ow, rw = words(original), words(revised)
    content = {w for w in ow if len(w) > 3}
    kept = sum(1 for w in content if w in set(rw)) / max(len(content), 1)
    result = {"language": lang, "js_distance": round(js_distance(original, revised), 3),
              "length_ratio": round(len(rw) / max(len(ow), 1), 2), "original_content_words_kept": round(kept, 3),
              "original": rates(original, lang), "revised": rates(revised, lang)}
    po, pr = pos_rates(original, lang), pos_rates(revised, lang)
    if po and pr:
        result["pos_original"], result["pos_revised"] = po, pr
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("original", type=Path)
    parser.add_argument("revised", type=Path)
    parser.add_argument("--lang", choices=sorted(STOP))
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    try:
        result = compare(args.original.read_text(encoding="utf-8"), args.revised.read_text(encoding="utf-8"), args.lang)
    except OSError as error:
        print(f"cannot read: {error}", file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    print(f"word distance {result['js_distance']} (in the paper, English essays: human edits 0.2-0.3, claude-haiku 0.476); "
          f"length x{result['length_ratio']}; original content words kept {round(100 * result['original_content_words_kept'])}%")
    for key in ("pronouns_per_100", "conjunctions_per_100"):
        print(f"{key}: {result['original'][key]} -> {result['revised'][key]}")
    if "pos_original" in result:
        for tag, value in result["pos_original"].items():
            print(f"{tag} %: {value} -> {result['pos_revised'][tag]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
