"""Conservative local signals for research and clarification requests."""
import re
import unicodedata
from pathlib import Path


RESEARCH = re.compile(
    r"\b(?:fai|fare|facci|faccia|fate|fammi|avvia|esegui|svolgi|conduci|effettua|facciamo)"
    r"\s+(?:(?:una|un|delle)\s+)?(?:ricerca|ricerche|indagine|indagini)\b"
    r"|\b(?:cerca|cercami|cercare|cerchiamo|trova|trovami|verifica|controlla)\s+"
    r"(?:sul\s+web|online|(?:delle\s+)?(?:fonti|informazioni|notizie|dati)|le\s+(?:ultime|alternative)|gli\s+ultimi)\b"
    r"|(?:^|[.!?;\n]\s*|\b(?:poi|quindi|e)\s+)(?:ricerca|ricercare|indaga)\s+(?:su|sul|sulla|sulle|informazioni)\b"
    r"|\b(?:do|perform|conduct|run|carry\s+out)\s+"
    r"(?:(?:some|a|an|broad|worldwide|global|detailed|online)\s+){0,3}(?:research|search|investigation)\b"
    r"|(?:^|[.!?;\n]\s*|\bthen\s+|\bplease\s+)research\b(?![./:-][\w]|\s+(?:completed|finished|done)\b)"
    r"|\b(?:search|look)\s+(?:up|for|into|on\s+(?:the\s+)?web)\b"
    r"|\blook\s+(?:it|this|that)\s+up\b"
    r"|\b(?:find|gather|collect)\s+(?:sources|information|current|latest)\b"
    r"|\b(?:web|online)\s+(?:search|research)\b"
)
EXPLANATION = re.compile(
    r"\bnon\s+(?:ho\s+capito|capisco|mi\s+(?:è|e)\s+chiaro|ci\s+arrivo)\b"
    r"|\b(?:spiegami|spiegamelo|spiegamela|me\s+lo\s+(?:ri)?spieghi|puoi\s+(?:ri)?spiegarmi)\b"
    r"|\b(?:cosa|che\s+cosa|che)\s+(?:significa|vuol\s+dire)\b"
    r"|\bcos[' ](?:è|e)\b"
    r"|\b(?:in|con)\s+parole\s+(?:più\s+)?semplici\b"
    r"|\bi\s+(?:do\s+not|don't|dont)\s+(?:understand|get\s+it)\b"
    r"|\bi(?:'m|\s+am)\s+(?:lost|confused)\b"
    r"|(?<![\w./:-])(?:explain(?![./:-][\w])|clarify|elaborate|break\s+(?:it|this|that)\s+down|walk\s+me\s+through)\b"
    r"|\b(?:plain\s+english|simpler\s+(?:words|terms))\b"
    r"|\bwhat\s+does(?:\s+\w+){1,8}\s+mean\b|\bwhat\s+is\b"
)
WIDE = re.compile(
    r"\b(?:broad|worldwide|global|globale|globally|mondiale|mondiali|ampia|ampio|"
    r"international|internazionale|internazionali|parallel|parallelo|parallele)\b"
    r"|\ba\s+tutto\s+campo\b|\b(?:multiple|diverse|più)\s+(?:queries|query|ricerche)\b"
)
NEGATION = re.compile(
    r"\b(?:non|senza|evita(?:\s+di)?|don't|do\s+not|not|without|avoid|skip|no\s+need\s+to)"
    r"(?:\s+(?:voglio|vorrei|devi|dovresti|serve|occorre|fare|che|tu|mi|to|please|"
    r"you|need|must|should|want|any|a|una|la|di|that)){0,5}\s*$"
)


def request_text(prompt):
    text = unicodedata.normalize("NFKC", prompt).casefold().replace("’", "'").replace("‘", "'")
    text = re.sub(r"```.*?```|~~~.*?~~~", " ", text, flags=re.S)
    text = re.sub(r"(?m)^\s*>.*$", " ", text)
    text = re.sub(r'`[^`\n]*`|"[^"\n]*"|“[^”\n]*”|«[^»\n]*»', " ", text)
    text = re.sub(r"(?<!\w)'[^'\n]*'(?!\w)", " ", text)
    return text


def positive_match(pattern, text):
    for match in pattern.finditer(text):
        prefix = re.split(r"[.!?;,\n]|\b(?:ma|but|però|however|invece)\b", text[:match.start()])[-1]
        if pattern is RESEARCH and re.search(r"\b(?:come|how\s+to|perché|why(?:\s+you)?)\s*$", prefix):
            continue
        if not NEGATION.search(prefix):
            return True
    return False


def classify_prompt(prompt):
    text = request_text(prompt)
    research = positive_match(RESEARCH, text)
    return {
        "research": research,
        "explanation": positive_match(EXPLANATION, text),
        "wide": research and positive_match(WIDE, text),
    }


def explanation_context():
    source = Path(__file__).resolve().parents[1] / "skills" / "vibe-explain" / "SKILL.md"
    body = source.read_text().split("---", 2)[2].strip()
    return (
        "[vibe-next explanation: matched] This turn requests clarification. "
        "Explain the most recent assistant reply in this conversation, unless the user "
        "explicitly names another subject. Give a detailed teaching explanation: "
        "introduce unfamiliar terms and prerequisite concepts before relying on them. "
        "The guidance below is already loaded; no skill selection or extra agent is needed.\n\n"
        + body.replace("<!-- Managed by VIBE NEXT. -->", "").strip()
    )
