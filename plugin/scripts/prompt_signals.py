"""Conservative local signals for research and clarification requests."""
import os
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
# Work on something people see or touch. Words, not file names: «button.js» or «layout.py» do not count.
_NAME = r"(?<![\w./:-])(?:{})(?![./:-]\w|\w)"
DESIGN = re.compile(_NAME.format("|".join([
    r"design[\s-]?system", r"(?:ui|ux)(?:/(?:ui|ux))?", r"user\s+(?:interface|experience)", r"interfacc(?:ia|e)",
    r"interfaces?", r"impaginazione", r"layout", r"wireframes?", r"mock-?ups?", r"responsive", r"css", r"styling",
    r"tipografia", r"typography", r"palette", r"dark\s+mode", r"tema\s+scuro", r"pop-?up", r"modale", r"modal",
    r"pulsant[ei]", r"bottone|bottoni", r"buttons?", r"schermat[ae]", r"screens?", r"componenti", r"components?",
    r"animazion[ei]", r"animations?", r"transizion[ei]", r"micro-?interactions?", r"microinterazion[ei]",
    r"icone", r"icons?", r"visual\s+qa", r"(?:tutti\s+i|ogni)\s+(?:device|dispositivi)", r"all\s+devices",
    r"estetica", r"aesthetics?", r"pi[uù]\s+elegante", r"more\s+elegant",
])))
NEGATION = re.compile(
    r"\b(?:non|senza|evita(?:\s+di)?|don't|do\s+not|not|without|avoid|skip|no\s+need\s+to)"
    r"(?:\s+(?:voglio|vorrei|devi|dovresti|serve|occorre|fare|che|tu|mi|to|please|"
    r"you|need|must|should|want|any|a|una|la|di|that|toccare|modificare|cambiare|rifare|"
    r"touch|change|modify|il|lo|le|gli|l'|the)){0,5}\s*$"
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
        "design": positive_match(DESIGN, text),
    }


DESIGN_SKILL = "design-system-generator"


def design_context(runtime):
    plugin_root = os.environ.get("PLUGIN_ROOT")
    skill_path = (Path(plugin_root) / "skills" / DESIGN_SKILL / "SKILL.md" if plugin_root else
                  Path(".agents") / "skills" / DESIGN_SKILL / "SKILL.md")
    load = (f"load the '{DESIGN_SKILL}' skill with the Skill tool (swissknife:{DESIGN_SKILL})"
            if runtime in ("claude", "lumo") else
            f"read {skill_path} and follow it")
    return (
        "[swissknife design: matched] This turn mentions interfaces or design. If the work concerns "
        f"something people see or touch (pages, apps, components, layout, motion, visual QA, a design system), "
        f"{load} before acting, then follow the project's own rules first. If the words only name code or "
        "a file unrelated to an interface, ignore this note."
    )


def explanation_context():
    source = Path(__file__).resolve().parents[1] / "skills" / "swissknife-explain" / "SKILL.md"
    body = source.read_text().split("---", 2)[2].strip()
    return (
        "[swissknife explanation: matched] This turn requests clarification. "
        "Explain the most recent assistant reply in this conversation, unless the user "
        "explicitly names another subject. Give a detailed teaching explanation: "
        "introduce unfamiliar terms and prerequisite concepts before relying on them. "
        "The guidance below is already loaded; no skill selection or extra agent is needed.\n\n"
        + body.replace("<!-- Managed by Swissknife. -->", "").strip()
    )
