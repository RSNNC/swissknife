#!/usr/bin/env python3
"""List occurrences worth reading again in a text, in Italian or English.

"assoluti" lists absolute words to check against the sources (scope, not style).

These are places to look at, not defects and not a score: a listed word can be
right where it is. Code, URLs, block quotes and quoted passages are skipped.
"""
import argparse
import html
import json
import re
import sys
from pathlib import Path

PATTERNS = {
    "it": {
        "annuncio": [r"\bin questa sezione\b", r"\bvediamo (ora|insieme|come)\b", r"\bdi seguito\b",
                     r"\bnei prossimi paragrafi\b", r"\bqui sotto (trovi|vedrai|spieghiamo)\b",
                     r"\bè importante (notare|sottolineare|ricordare)\b", r"\bvale la pena (notare|ricordare)\b",
                     r"\becco perché\b", r"\bin questo (articolo|documento|testo)\b"],
        "riassunto": [r"\bin sintesi\b", r"\bin conclusione\b", r"\briassumendo\b", r"\binsomma\b",
                      r"\bin definitiva\b", r"\bin poche parole\b", r"\bda ricordare\b", r"\bin breve\b"],
        "parafrasi": [r"\bcioè\b", r"\bin altre parole\b", r"\bovvero\b", r"\bvale a dire\b", r"\bossia\b"],
        "fiducia": [r"\bpotent[ei]\b", r"\bfantastic[oaie]\b", r"\bstraordinari[oae]\b", r"\brivoluzionari[oae]\b",
                    r"\bsenza (pensieri|sforzo|problemi)\b", r"\bin tutta tranquillità\b", r"\btrasparent[ei]\b",
                    r"\bsemplicissim[oaie]\b", r"\binnovativ[oaie]\b", r"\brobust[oaie]\b", r"\bperfett[oaie]\b",
                    r"\bincredibil[ei]\b", r"\bunic[oa] nel suo genere\b"],
        "autorità": [r"\bgli esperti\b", r"\b(gli |numerosi |diversi |molti )?studi (dimostrano|mostrano|indicano)\b",
                     r"\bsecondo (molti|alcuni|gli esperti)\b", r"\bè (noto|risaputo) che\b", r"\bmolti utenti\b"],
        "firma": [r"\bnon solo\b[^.?!\n]{1,80}\bma anche\b", r"\bnon (è|si tratta di)\b[^.?!\n]{1,60}[,;:]\s*(è|ma)\b",
                  r"\bimmagina\b", r"\bnel mondo (di oggi|odierno|frenetico)\b", r"\bsfida\b"],
        "assoluti": [r"\bsolo\b", r"\bsoltanto\b", r"\bogni\b", r"\bsempre\b", r"\bmai\b", r"\btutt[ie]\b",
                     r"\bnessun[oa]?\b", r"\bqualsiasi\b", r"\bqualunque\b", r"\bgarantit[oaie]\b"],
        "calco": [r"\bimpatt(are|a|ano|ato|ando)\b", r"\bfare la differenza\b", r"\bgioca(re|no)? un ruolo\b",
                  r"\bimplementa(re|to|zione)\b", r"\bsupporta(re|to|no)?\b", r"\bva(do|i|nno)? a (vedere|fare|creare)\b",
                  r"\bfocalizzar(si|e)\b", r"\bin termini di\b", r"\bal fine di\b"],
    },
    "en": {
        "annuncio": [r"\bin this (section|article|document|guide)\b", r"\blet'?s (take a look|explore|dive)\b",
                     r"\bbelow (we|you'll)\b", r"\bit('s| is) (important|worth) (to note|noting|mentioning)\b",
                     r"\bhere'?s why\b", r"\bwe will (look at|explore|discuss)\b"],
        "riassunto": [r"\bin (summary|conclusion|short|a nutshell)\b", r"\bto (sum up|summari[sz]e)\b",
                      r"\bultimately\b", r"\bthe bottom line\b", r"\bkey takeaways?\b"],
        "parafrasi": [r"\bin other words\b", r"\bthat is to say\b", r"\bi\.e\.", r"\bput (simply|differently)\b"],
        "fiducia": [r"\bpowerful\b", r"\bseamless(ly)?\b", r"\brobust\b", r"\beffortless(ly)?\b", r"\bcutting-edge\b",
                    r"\brevolutionary\b", r"\bgame-?chang(er|ing)\b", r"\bincredibl[ey]\b", r"\bamazing\b",
                    r"\bstate-of-the-art\b", r"\bworld-class\b", r"\bpeace of mind\b", r"\bworry-free\b"],
        "autorità": [r"\bexperts (say|agree|believe)\b", r"\bstudies (show|suggest|have shown)\b",
                     r"\bresearch (shows|suggests)\b", r"\bit is (well[- ])?known that\b", r"\bmany users\b"],
        "firma": [r"\bnot only\b[^.?!\n]{1,80}\bbut also\b", r"\bit'?s not (just )?\w+[^.?!\n]{0,40}[,;:—-]\s*it'?s\b",
                  r"\bimagine\b", r"\bdelve\b", r"\btapestry\b", r"\blandscape\b", r"\bunlock\b", r"\belevate\b",
                  r"\bnavigat(e|ing) the\b", r"\bin today'?s (fast-paced )?world\b", r"\bjourney\b"],
        "assoluti": [r"\bonly\b", r"\bevery\b", r"\balways\b", r"\bnever\b", r"\ball\b", r"\bnone\b",
                     r"\bno one\b", r"\bany\b", r"\bguarantee[sd]?\b", r"\bentirely\b", r"\bcompletely\b"],
        "calco": [],
    },
}
NOMINAL = {
    "it": r"\b\w{3,}(zione|zioni|mento|menti|ità|enza|enze|anza|anze)\b",
    "en": r"\b\w{3,}(tion|tions|ment|ments|ness|ity|ities|ance|ence)\b",
}
STOP = {"it": {"il", "la", "che", "di", "e", "non", "per", "una", "sono", "con", "del", "della", "gli", "è"},
        "en": {"the", "and", "of", "to", "is", "that", "for", "with", "are", "this", "you", "it", "not"}}


def plain_text(raw, suffix):
    text = raw
    if suffix in (".html", ".htm", ".svelte", ".xml"):
        text = re.sub(r"(?is)<(script|style)\b.*?</\1>", " ", text)
        text = re.sub(r"(?s)<[^>]+>", "\n", text)
        text = html.unescape(text)
    text = re.sub(r"(?s)```.*?```", lambda m: "\n" * m.group(0).count("\n"), text)
    text = re.sub(r"`[^`\n]*`", " ", text)
    text = re.sub(r"https?://\S+|www\.\S+", " ", text)
    lines = []
    for line in text.splitlines():
        lines.append("" if line.lstrip().startswith(">") else line)
    text = "\n".join(lines)
    # Quoted passages are someone else's words.
    text = re.sub(r"[“«\"][^”»\"\n]{1,300}[”»\"]", lambda m: " " * len(m.group(0)), text)
    return text


def guess_language(text):
    words = re.findall(r"[a-zàèéìòù']+", text.lower())
    score = {lang: sum(word in STOP[lang] for word in words) for lang in STOP}
    return max(score, key=score.get)


def analyse(text, language):
    words = re.findall(r"\w+(?:'\w+)?", text)
    total = max(len(words), 1)
    lines = text.splitlines()
    found = {}
    for category, patterns in PATTERNS[language].items():
        hits = []
        for number, line in enumerate(lines, 1):
            for pattern in patterns:
                for match in re.finditer(pattern, line, re.I):
                    start = max(match.start() - 40, 0)
                    hits.append({"line": number, "match": match.group(0),
                                 "context": line[start:match.end() + 40].strip()})
        found[category] = hits
    dashes = [{"line": n, "match": "—", "context": l.strip()[:120]}
              for n, l in enumerate(lines, 1) for _ in re.finditer(r"\s[—–]\s", l)]
    questions = [{"line": n, "match": "?", "context": l.strip()[:120]}
                 for n, l in enumerate(lines, 1) for _ in re.finditer(r"\?", l)]
    found["trattino_lungo"] = dashes
    found["domande"] = questions
    nominal = len(re.findall(NOMINAL[language], text, re.I))
    summary = {key: {"count": len(hits), "per_100_words": round(100 * len(hits) / total, 2)}
               for key, hits in found.items()}
    summary["suffissi_nominali"] = {"count": nominal, "per_100_words": round(100 * nominal / total, 2),
                                    "note": "words with these suffixes, a rough estimate of noun-heavy style"}
    return {"language": language, "words": len(words), "summary": summary, "occurrences": found}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("text", type=Path)
    parser.add_argument("--lang", choices=sorted(PATTERNS))
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--solo", metavar="CATEGORIA", help="list only one category, e.g. assoluti")
    args = parser.parse_args(argv)
    try:
        raw = args.text.read_text(encoding="utf-8")
    except OSError as error:
        print(f"cannot read text: {error}", file=sys.stderr)
        return 2
    text = plain_text(raw, args.text.suffix.lower())
    result = analyse(text, args.lang or guess_language(text))
    if args.solo:
        result["occurrences"] = {k: v for k, v in result["occurrences"].items() if k == args.solo}
        result["summary"] = {k: v for k, v in result["summary"].items() if k == args.solo}
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    print(f"{args.text}: {result['words']} words, language {result['language']}. "
          "Occurrences to read again (not defects, not a score):")
    for key, value in result["summary"].items():
        if value["count"]:
            print(f"- {key}: {value['count']} ({value['per_100_words']} per 100 words)")
    for key, hits in result["occurrences"].items():
        for hit in hits:
            print(f"  {key} line {hit['line']}: …{hit['context']}…")
    return 0


if __name__ == "__main__":
    sys.exit(main())
