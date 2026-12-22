#!/usr/bin/env python3
"""Checks on syntax, concision, prose and vocabulary of a text, for the chosen tone.

Every finding points at a passage, so the editor can propose a local change; nothing is a score and
nothing is rewritten here. A finding can be right where it is: read it before acting.

  controlli.py TEXT --tone diretto [--lang it] [--max-words 250] [--owner WORDS.txt]
               [--rename vibe-next=swissknife ...] [--interface] [--json]
  controlli.py TEXT --tone mio-stile --sample MINE.md   sentence length and habitual words come from the samples
"""
import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import conteggi  # noqa: E402

OWN = "mio-stile"
TONE_MAX_SENTENCE = {"colloquiale": 35, "diretto": 22, "sobrio": 28}

PASSIVE = {
    "it": r"\b(viene|vengono|venne|verrà|verranno|è stat[oaie]|sono stat[ie]|era stat[oa]|fu|furono)\s+\w+(at[oaie]|ut[oaie]|it[oaie])\b",
    "en": r"\b(is|are|was|were|been|being|be)\s+(\w+ly\s+)?\w+(ed|en)\b",
}
NOMINAL_OF = {
    "it": r"\b(la|il|lo|l'|una|un)\s*\w{3,}(zione|mento|ità|enza|anza)\s+(di|del|della|dei|delle|degli|dello)\b",
    "en": r"\b(the|a|an)\s+\w{3,}(tion|ment|ance|ence)\s+of\b",
}
SUBORDINATORS = {
    "it": {"che", "perché", "quando", "se", "mentre", "dove", "poiché", "affinché", "sebbene", "benché", "cui", "quale"},
    "en": {"that", "which", "who", "because", "when", "if", "while", "where", "although", "since", "whose"},
}
CONNECTORS = {
    "it": [r"\binoltre\b", r"\bquindi\b", r"\bdunque\b", r"\bpertanto\b", r"\btuttavia\b", r"\bperaltro\b",
           r"\bin particolare\b", r"\bdi conseguenza\b", r"\bin aggiunta\b", r"\bal tempo stesso\b", r"\bd'altra parte\b"],
    "en": [r"\bmoreover\b", r"\bfurthermore\b", r"\badditionally\b", r"\bhowever\b", r"\btherefore\b", r"\bthus\b",
           r"\bin addition\b", r"\bat the same time\b", r"\bon the other hand\b", r"\bconsequently\b"],
}
# Spoken and slang words: fine in colloquiale, out of tone elsewhere.
SLANG = {
    "it": [r"\bfig[oaie]\b", r"\bfighissim[oaie]\b", r"\bfigaggine\b", r"\bslopp\w*\b", r"\bfa(nno)? pena\b",
           r"\broba\b", r"\bcasino\b", r"\bboh\b", r"\btipo\b(?! di)", r"\bwow\b", r"\btop\b", r"\bpazzesc[oaih]\w*\b",
           r"\bti dico\b", r"\bcome ti dicevo\b", r"\bin pratica\b", r"\bbeh\b", r"\bok\b", r"\bmega\b",
           r"\bun sacco di\b", r"\bsbatti\w*\b", r"\bfregatura\b", r"\b(molto|tanto),\s*(molto|tanto)\b"],
    "en": [r"\bcool\b", r"\bawesome\b", r"\bstuff\b", r"\bkinda\b", r"\bgonna\b", r"\bwanna\b", r"\bsuper\b",
           r"\bbasically\b", r"\blike,\b", r"\bok(ay)?\b", r"\ba bunch of\b", r"\bsucks?\b"],
}
# Words models reach for; plus the trust and calque lists of conteggi.
MODEL_WORDS = {
    "it": [r"\bfondamental[ei]\b", r"\bcrucial[ei]\b", r"\bsoluzion[ei]\b", r"\becosistema\b", r"\bfluid[oaie]\b",
           r"\bottimizzat[oaie]\b", r"\bsfruttar(e|ne)\b", r"\bpotenziar(e|ne)\b", r"\bvalore aggiunto\b",
           r"\besperienza (utente )?(unica|fluida|ottimale)\b", r"\bin modo (semplice|efficace|intuitivo)\b",
           r"\bintuitiv[oaie]\b", r"\ball'avanguardia\b", r"\bpunto di riferimento\b", r"\bsinergi[ae]\b"],
    "en": [r"\bcrucial\b", r"\bsolutions?\b", r"\becosystem\b", r"\bleverage\b", r"\bstreamline[ds]?\b",
           r"\bempower\w*\b", r"\bintuitive\b", r"\bunparalleled\b", r"\bholistic\b", r"\brobust\b", r"\bseamless\w*\b",
           r"\bin a (simple|effective) way\b", r"\bvalue proposition\b", r"\bsynerg\w+\b"],
}
# Sentences about the page or the interface itself (--interface): often an element to remove.
INTERFACE = {
    "it": [r"\b(ogni|ciascuna|le|una) voc[ei]\b", r"\b(questa|una|la|nella|in) pagina\b", r"\b(l'|un |nell'|dell')elenco\b",
           r"\bqui (sotto|sopra|trovi|trovate|puoi|potete)\b", r"\b(questa|in questa|nella) sezione\b",
           r"\bclicc\w+\b", r"\btrov(i|ate|erai|erete)\b", r"\brimand(a|ano)\b", r"\bport(a|ano) (a|al|alla|ai|alle|lì)\b"],
    "en": [r"\b(each|every) (entry|item|link|card)\b", r"\b(this|a|the) page\b", r"\bthe list\b", r"\b(this|the) section\b",
           r"\bbelow\b", r"\bclick\w*\b", r"\b(here )?you('ll| will| can)? find\b", r"\b(leads?|links?|takes you) to\b"],
}
COMMON = {
    "it": {"questo", "questa", "questi", "queste", "quello", "quella", "quelli", "quelle", "perché", "anche", "quando",
           "sono", "essere", "fare", "come", "dove", "molto", "tutto", "tutti", "ancora", "invece", "allora", "proprio",
           "sempre", "altri", "altro", "altra", "deve", "devono", "credo", "penso", "dovrebbe", "possono", "senza"},
    "en": {"which", "there", "their", "about", "would", "should", "could", "these", "those", "where", "because"},
}
SECOND_PERSON = {
    "tu": r"\b(tu|ti|tuo|tua|tuoi|tue|hai|sei|puoi|vuoi|devi|trovi|scegli|apri|scarichi|installi)\b",
    "voi": r"\b(voi|vi|vostr[oaie]|avete|siete|potete|volete|dovete|trovate|scegliete)\b",
    "Lei": r"(?<=[a-zà-ù,] )(Lei|Suo|Sua|Suoi|Sue)\b",
}


def sentences(text):
    out = []
    for number, line in enumerate(text.splitlines(), 1):
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or stripped.startswith("|"):
            continue
        stripped = re.sub(r"^([-*+]|\d+[.)])\s+", "", stripped)
        for piece in re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-Ý«\"(])", stripped):
            words = re.findall(r"\w+(?:'\w+)?", piece)
            if words:
                out.append({"line": number, "text": piece, "words": words})
    return out


def finding(category, check, line, passage, note):
    return {"category": category, "check": check, "line": line, "passage": passage[:200], "note": note}


def check(raw, tone, lang=None, suffix=".md", max_words=None, owner=None, renames=(), interface=False, samples=()):
    text = conteggi.plain_text(raw, suffix)
    lang = lang or conteggi.guess_language(text)
    sents = sentences(text)
    total = sum(len(s["words"]) for s in sents) or 1
    found = []

    # Syntax
    habits = " ".join(conteggi.plain_text(s, ".md") for s in samples)
    if tone == OWN:
        lengths = sorted(len(s["words"]) for sample in samples for s in sentences(conteggi.plain_text(sample, ".md")))
        if not lengths:
            raise ValueError("mio-stile needs a sample with sentences")
        limit = max(lengths[int(0.9 * (len(lengths) - 1))], 15)  # nine sentences out of ten of theirs are within it
    else:
        limit = TONE_MAX_SENTENCE[tone]
    for s in sents:
        if len(s["words"]) > limit:
            found.append(finding("sintassi", "frase lunga", s["line"], s["text"],
                                 f"{len(s['words'])} words, the {tone} tone keeps sentences under {limit}"))
        subs = sum(w.lower() in SUBORDINATORS[lang] for w in s["words"])
        if subs >= 3:
            found.append(finding("sintassi", "subordinate annidate", s["line"], s["text"],
                                 f"{subs} subordinating words in one sentence"))
        for m in re.finditer(PASSIVE[lang], s["text"], re.I):
            found.append(finding("sintassi", "passivo", s["line"], m.group(0), "who does it? an active verb may say it"))
        for m in re.finditer(NOMINAL_OF[lang], s["text"], re.I):
            found.append(finding("sintassi", "nome al posto del verbo", s["line"], m.group(0), "a verb may say it"))

    # Concision
    occ = conteggi.analyse(text, lang)["occurrences"]
    for key, label in (("annuncio", "annuncio"), ("riassunto", "riepilogo"), ("parafrasi", "parafrasi")):
        for hit in occ.get(key, []):
            found.append(finding("sintesi", label, hit["line"], hit["context"], hit["match"]))
    seen = []
    for s in sents:
        bag = {w.lower() for w in s["words"] if len(w) > 3}
        if len(bag) < 4:
            continue
        for other in seen:
            overlap = len(bag & other["bag"]) / min(len(bag), len(other["bag"]))
            if overlap >= 0.8:
                found.append(finding("sintesi", "ripetizione", s["line"], s["text"],
                                     f"repeats line {other['line']} ({round(overlap * 100)}% of the words)"))
                break
        seen.append({"line": s["line"], "bag": bag})
    if max_words and total > max_words:
        found.append(finding("sintesi", "lunghezza", 0, "", f"{total} words, the brief asks for at most {max_words}; "
                             "cut whole sentences, never the limits or conditions of a claim"))

    # Prose
    starts = [s["words"][0].lower() for s in sents]
    for i in range(len(starts) - 2):
        if starts[i] == starts[i + 1] == starts[i + 2]:
            found.append(finding("prosa", "stesso attacco", sents[i]["line"], sents[i]["text"],
                                 f"three sentences in a row start with «{starts[i]}»"))
    n_conn = 0
    for s in sents:
        for pattern in CONNECTORS[lang]:
            for m in re.finditer(pattern, s["text"], re.I):
                n_conn += 1
                found.append(finding("prosa", "connettivo", s["line"], m.group(0), "is the link needed, or does order say it?"))
    for key, label in (("firma", "mossa da modello"), ("fiducia", "parola di fiducia"), ("autorità", "autorità vaga")):
        for hit in occ.get(key, []):
            found.append(finding("prosa", label, hit["line"], hit["context"], hit["match"]))
    for hit in occ.get("trattino_lungo", []):
        found.append(finding("prosa", "trattino lungo", hit["line"], hit["context"], "a full stop or a comma may do"))
    lines = [l for l in text.splitlines() if l.strip()]
    if lines and re.search(r"[!]\s*$", lines[-1]):
        found.append(finding("prosa", "chiusura a effetto", len(text.splitlines()), lines[-1], "a closing line nobody asked for?"))

    # Vocabulary
    if tone != "colloquiale":
        for s in sents:
            for pattern in SLANG.get(lang, []):
                if re.search(pattern, habits, re.I):
                    continue  # the user writes like this
                for m in re.finditer(pattern, s["text"], re.I):
                    found.append(finding("vocabolario", "fuori tono", s["line"], m.group(0),
                                         f"spoken or slang, out of the {tone} tone"))
    for s in sents:
        for pattern in MODEL_WORDS[lang]:
            if re.search(pattern, habits, re.I):
                continue
            for m in re.finditer(pattern, s["text"], re.I):
                found.append(finding("vocabolario", "parola da modello", s["line"], m.group(0), "say what it does instead"))
    for hit in occ.get("calco", []):
        found.append(finding("vocabolario", "calco", hit["line"], hit["context"], hit["match"]))
    for pair in renames:
        old, _, new = pair.partition("=")
        for number, line in enumerate(text.splitlines(), 1):
            if old and re.search(rf"\b{re.escape(old)}\b", line, re.I):
                found.append(finding("vocabolario", "nome superato", number, line.strip(), f"now «{new}»"))
    if lang == "it":
        forms = {k: len(re.findall(p, text, 0 if k == "Lei" else re.I)) for k, p in SECOND_PERSON.items()}
        used = [k for k, v in forms.items() if v]
        if len(used) > 1:
            found.append(finding("vocabolario", "registro misto", 0, "", f"the reader is addressed as {', '.join(used)}: "
                                 f"{forms}"))
    if owner:
        plain_owner = re.sub(r"https?://\S+|www\.\S+", " ", owner)
        own = Counter(w.lower() for w in re.findall(r"[^\W\d_]{5,}", plain_owner) if w.lower() not in COMMON[lang])
        have = {w.lower() for w in re.findall(r"[^\W\d_]+", text)}
        missing = [w for w, c in own.most_common() if c >= 2 and w not in have][:12]
        if missing:
            found.append(finding("vocabolario", "termini del proprietario assenti", 0, ", ".join(missing),
                                 "words the owner used more than once and the text does not: replaced by synonyms?"))

    # Interface texts: headings included, one finding per line
    if interface:
        for number, line in enumerate(text.splitlines(), 1):
            hits = [m.group(0) for p in INTERFACE[lang] for m in re.finditer(p, line, re.I)]
            if hits:
                found.append(finding("interfaccia", "parla dell'interfaccia", number, line.strip(),
                                     f"{', '.join(hits)}: does the reader need this element, or do they see it already?"))

    by_cat = Counter(f["category"] for f in found)
    return {"language": lang, "tone": tone, "words": total, "sentences": len(sents),
            "connectors_per_100_words": round(100 * n_conn / total, 2),
            "counts": {c: by_cat.get(c, 0) for c in ("sintassi", "sintesi", "prosa", "vocabolario")
                       + (("interfaccia",) if interface else ())},
            "findings": found}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("text", type=Path)
    parser.add_argument("--tone", choices=sorted([*TONE_MAX_SENTENCE, OWN]), required=True)
    parser.add_argument("--sample", type=Path, action="append", default=[], help="texts the user wrote, for mio-stile")
    parser.add_argument("--lang", choices=sorted(PASSIVE))
    parser.add_argument("--max-words", type=int)
    parser.add_argument("--owner", type=Path, help="the owner's words, to see which of their terms disappeared")
    parser.add_argument("--rename", action="append", default=[], metavar="OLD=NEW")
    parser.add_argument("--interface", action="store_true",
                        help="titles, labels, help lines: also list sentences about the page or the interface itself")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    if (args.tone == OWN) != bool(args.sample):
        parser.error(f"{OWN} needs --sample, the other tones take none")
    try:
        samples = [p.read_text(encoding="utf-8") for p in args.sample]
        raw = args.text.read_text(encoding="utf-8")
        owner = args.owner.read_text(encoding="utf-8") if args.owner else None
    except OSError as error:
        print(f"cannot read: {error}", file=sys.stderr)
        return 2
    try:
        result = check(raw, args.tone, args.lang, args.text.suffix.lower(), args.max_words, owner, args.rename,
                       args.interface, samples)
    except ValueError as error:
        print(error, file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    print(f"{args.text}: {result['words']} words, {result['sentences']} sentences, tone {result['tone']}. "
          f"Findings to read (not a score): " + ", ".join(f"{k} {v}" for k, v in result["counts"].items()))
    for f in result["findings"]:
        where = f"line {f['line']}" if f["line"] else "text"
        print(f"- [{f['category']}] {f['check']} ({where}): «{f['passage']}» — {f['note']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
