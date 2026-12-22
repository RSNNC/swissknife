#!/usr/bin/env python3
"""writer skill: brief check, occurrence list, revision description, Codex session roles."""
import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = ROOT / "plugin" / "skills" / "writer" / "scripts"


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


brief = load(SCRIPTS / "brief_check.py", "brief_check")
conteggi = load(SCRIPTS / "conteggi.py", "conteggi")
modifiche = load(SCRIPTS / "modifiche.py", "modifiche")
applica = load(SCRIPTS / "applica.py", "applica")
distorsione = load(SCRIPTS / "distorsione.py", "distorsione")
tono = load(SCRIPTS / "tono.py", "tono")
fatti = load(SCRIPTS / "fatti.py", "fatti")
sys.path.insert(0, str(SCRIPTS))
controlli = load(SCRIPTS / "controlli.py", "controlli")
launcher = load(ROOT / "tools" / "swissknife.py", "swissknife_launcher")


class BriefCheck(unittest.TestCase):
    def test_reports_missing_empty_and_unreadable_without_blocking(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "source.md"
            source.write_text("x")
            text = (f"## Genre\nreport\n## Lingua\nit\n## Reader\n(…)\n## Goal\nDecide\n"
                    f"## Sources\n- {source} — data\n- /missing/file.md — gone\n")
            report = brief.check(text, Path(directory))
            self.assertIn("tone", report["missing"])
            self.assertIn("reader", report["empty"])
            self.assertEqual(report["unreadable_sources"], ["/missing/file.md"])
            path = Path(directory) / "brief.md"
            path.write_text(text)
            self.assertEqual(brief.main([str(path)]), 0)

    def test_notes_a_brief_with_neither_quotes_nor_sources(self):
        report = brief.check("## Tone\ndiretto\n## Genre\npage\n## Language\nen\n## Reader\nUsers\n## Goal\nSell\n"
                             "## Owner's words\n(…)\n## Facts\n- Runs on Linux 6\n", Path("."))
        self.assertEqual(report["empty"], [])
        self.assertTrue(any("paraphrase" in note for note in report["notes"]))


class Tone(unittest.TestCase):
    def test_tone_is_saved_per_project_and_genre_and_read_back(self):
        with tempfile.TemporaryDirectory() as project:
            self.assertIsNone(tono.get(project, "public page"))
            self.assertEqual(tono.main(["get", project, "public page"]), 1)
            tono.save(project, "Public page", "diretto")
            tono.save(project, "report", "sobrio")
            self.assertEqual(tono.get(project, "public page"), "diretto")
            self.assertEqual(tono.get(project, "report"), "sobrio")
            with self.assertRaises(ValueError):
                tono.save(project, "report", "professionale")

    def test_own_style_needs_samples_and_forgets_them_when_the_tone_changes(self):
        with tempfile.TemporaryDirectory() as project:
            mine = Path(project) / "mio.md"
            mine.write_text("Scrivo così. Poco.", encoding="utf-8")
            with self.assertRaises(ValueError):
                tono.save(project, "post", "mio-stile")
            with self.assertRaises(ValueError):
                tono.save(project, "post", "diretto", [mine])
            self.assertEqual(tono.main(["set", project, "post", "mio-stile", "--sample", str(mine) + "x"]), 2)
            self.assertIsNone(tono.get(project, "post"))
            self.assertEqual(tono.main(["set", project, "post", "mio-stile", "--sample", str(mine)]), 0)
            self.assertEqual(tono.samples(project, "post"), [str(mine.resolve())])
            self.assertEqual(tono.load(project)["samples"]["post"], ["mio.md"])
            tono.save(project, "post", "sobrio")
            self.assertEqual(tono.samples(project, "post"), [])


class Facts(unittest.TestCase):
    SOURCE = "Il pagamento arriva entro 60 giorni. Per dubbi scrivi a Marta Riva o a info@riva.example."
    SAMPLE = "Domenica ho visto Geppetto al mercato e mi ha detto che il pane costa 4 euro, figurati."

    def test_missing_and_added_facts(self):
        result = fatti.compare("Paghiamo entro 30 giorni. Per dubbi c'è Marta Riva.", [self.SOURCE])
        self.assertEqual(sorted(result["missing"]), ["60", "info@riva.example"])
        self.assertEqual(result["added"], ["30"])

    def test_a_faithful_rewrite_has_nothing_to_report(self):
        text = "Hai un dubbio? Scrivi a Marta Riva, info@riva.example. Paghiamo entro 60 giorni."
        self.assertEqual(fatti.compare(text, [self.SOURCE], [self.SAMPLE]),
                         {"missing": [], "added": [], "from_sample": [], "copied_from_sample": []})

    def test_sample_gives_style_not_facts_or_sentences(self):
        text = "Marta Riva e Geppetto pagano entro 60 giorni, e mi ha detto che il pane costa 4 euro."
        result = fatti.compare(text, [self.SOURCE], [self.SAMPLE])
        self.assertEqual(sorted(result["from_sample"]), ["4", "Geppetto"])
        self.assertEqual(result["copied_from_sample"], ["e mi ha detto che il pane costa 4 euro"])


class Checks(unittest.TestCase):
    TEXT = ("# Titolo\n\nLa configurazione del sistema viene gestita dal modulo, che è una soluzione fondamentale. "
            "È figo e fa pena. Inoltre funziona bene con vibe-next.\n\n"
            "Il modulo installa il programma sul computer della persona che lo usa ogni giorno con piacere, "
            "anche quando la rete è lenta e il computer è vecchio e pieno di altri programmi.\n"
            "Il modulo installa il programma sul computer della persona che lo usa.\n")

    def kinds(self, result):
        return {(f["category"], f["check"]) for f in result["findings"]}

    def test_the_four_families_find_their_passages(self):
        result = controlli.check(self.TEXT, "diretto", "it", renames=["vibe-next=swissknife"])
        kinds = self.kinds(result)
        for expected in (("sintassi", "frase lunga"), ("sintassi", "passivo"), ("sintassi", "nome al posto del verbo"),
                         ("sintesi", "ripetizione"), ("prosa", "connettivo"), ("vocabolario", "fuori tono"),
                         ("vocabolario", "parola da modello"), ("vocabolario", "nome superato")):
            self.assertIn(expected, kinds)

    def test_slang_is_in_tone_when_colloquial_and_long_sentences_depend_on_tone(self):
        colloquial = self.kinds(controlli.check(self.TEXT, "colloquiale", "it"))
        self.assertNotIn(("vocabolario", "fuori tono"), colloquial)
        self.assertNotIn(("sintassi", "frase lunga"), colloquial)

    def test_own_style_takes_limits_and_habits_from_the_sample(self):
        sample = "Che figo il lago. " + "Io ci vado quando posso e quando la strada è libera perché mi piace guardare l'acqua. " * 9
        text = "È figo e fa pena. " + " ".join(["parola"] * 18) + "."
        result = controlli.check(text, "mio-stile", "it", samples=[sample])
        slang = [f["passage"] for f in result["findings"] if f["check"] == "fuori tono"]
        self.assertEqual(slang, ["fa pena"])
        self.assertIn(("sintassi", "frase lunga"), self.kinds(result))
        with self.assertRaises(ValueError):
            controlli.check(text, "mio-stile", "it")

    def test_owner_terms_missing_and_mixed_register(self):
        result = controlli.check("Tu scarichi il file. Voi potete aprirlo.\n", "diretto", "it",
                                 owner="Il catalogo vivo, il catalogo vivo, sempre il catalogo. https://x.it/catalogo")
        kinds = self.kinds(result)
        self.assertIn(("vocabolario", "registro misto"), kinds)
        missing = [f for f in result["findings"] if f["check"] == "termini del proprietario assenti"]
        self.assertIn("catalogo", missing[0]["passage"])

    def test_interface_sentences_are_listed_only_when_asked_and_in_headings_too(self):
        text = "# Ogni voce dell'elenco porta alla cosa che descrive\n\nIl bot salva la foto.\n"
        self.assertNotIn("interfaccia", controlli.check(text, "diretto", "it")["counts"])
        result = controlli.check(text, "diretto", "it", interface=True)
        found = [f for f in result["findings"] if f["category"] == "interfaccia"]
        self.assertEqual([f["line"] for f in found], [1])
        english = controlli.check("<h1>Each entry leads to its project</h1><p>We ship on Friday.</p>", "diretto", "en",
                                  ".html", interface=True)
        self.assertEqual(english["counts"]["interfaccia"], 1)

    def test_elements_are_judged_before_and_without_the_transformation(self):
        skill = (SCRIPTS.parent / "SKILL.md").read_text(encoding="utf-8")
        editor = (ROOT / "plugin" / "agents" / "editor.md").read_text(encoding="utf-8")
        self.assertLess(skill.index("## Interface texts"), skill.index("## Correction"))
        self.assertIn("not tell it which transformation was asked", " ".join(skill.split()))
        self.assertIn("## Task `elements`", editor)

    def test_an_existing_text_is_corrected_or_rewritten_as_the_user_chooses(self):
        skill = (SCRIPTS.parent / "SKILL.md").read_text(encoding="utf-8")
        writer = (ROOT / "plugin" / "agents" / "writer.md").read_text(encoding="utf-8")
        for heading in ("## Correction", "## Rewrite"):
            self.assertIn(heading, skill)
        self.assertLess(skill.index("correct it or rewrite it?"), skill.index("## Which mode"))
        self.assertIn("## Task `rewrite`", writer)


class Occurrences(unittest.TestCase):
    def test_lists_italian_occurrences_and_skips_quotes_code_and_urls(self):
        text = conteggi.plain_text(
            "In sintesi, è importante notare che il prodotto è potente.\n"
            "> In sintesi citata dall'autore\n`in sintesi` https://x.it/in-sintesi\n"
            "Lui ha detto «in sintesi» e basta. Cioè funziona.\n", ".md")
        result = conteggi.analyse(text, "it")
        self.assertEqual(result["summary"]["riassunto"]["count"], 1)
        self.assertEqual(result["summary"]["annuncio"]["count"], 1)
        self.assertEqual(result["summary"]["fiducia"]["count"], 1)
        self.assertEqual(result["summary"]["parafrasi"]["count"], 1)

    def test_plural_suffixes_and_language_guess(self):
        text = "Le implementazioni e i miglioramenti delle funzionalità sono qui, e non altrove."
        self.assertEqual(conteggi.guess_language(text), "it")
        self.assertEqual(conteggi.analyse(text, "it")["summary"]["suffissi_nominali"]["count"], 3)

    def test_english_signature_moves(self):
        text = "It's not just a tool, it's a seamless journey. Let's dive in."
        summary = conteggi.analyse(text, "en")["summary"]
        self.assertGreaterEqual(summary["firma"]["count"], 2)
        self.assertEqual(summary["fiducia"]["count"], 1)
        self.assertEqual(summary["annuncio"]["count"], 1)

    def test_absolute_words_are_listed_for_scope_checks(self):
        summary = conteggi.analyse("Windows is checked only on CI. Ogni ricordo arriva sempre.", "en")["summary"]
        self.assertEqual(summary["assoluti"]["count"], 1)
        self.assertEqual(conteggi.analyse("Ogni ricordo arriva sempre.", "it")["summary"]["assoluti"]["count"], 2)

    def test_html_text_only(self):
        raw = "<html><style>.a{}</style><script>var x='in sintesi'</script><p>In sintesi: ok</p></html>"
        self.assertEqual(conteggi.analyse(conteggi.plain_text(raw, ".html"), "it")["summary"]["riassunto"]["count"], 1)


class RevisionDescription(unittest.TestCase):
    def test_flags_negation_and_number_changes_however_small(self):
        result = modifiche.describe("Il pagamento non avviene entro 60 giorni.", "Il pagamento avviene entro 30 giorni.")
        flags = {flag for change in result["changes"] for flag in change["flags"]}
        self.assertEqual(flags, {"negation", "number"})
        self.assertLess(result["share_changed"], 0.25)

    def test_identical_text_has_no_changes(self):
        self.assertEqual(modifiche.describe("Uguale.", "Uguale.")["changes"], [])


class LocalInterventions(unittest.TestCase):
    def test_applies_only_local_unique_non_overlapping_changes(self):
        text = "Vediamo ora come funziona. Il bot salva la foto. Il bot salva la foto."
        out, applied, refused = applica.apply(text, [
            {"passage": "Vediamo ora come funziona. ", "replacement": ""},
            {"passage": "Il bot salva la foto.", "replacement": "Salva."},
            {"passage": "come funziona", "replacement": "x"},
            {"passage": "Vediamo", "replacement": "Questa frase diventa molto più lunga di quella di prima"}])
        self.assertEqual(out, "Il bot salva la foto. Il bot salva la foto.")
        self.assertEqual(len(applied), 1)
        reasons = sorted(item["why"] for item in refused)
        self.assertEqual(len(refused), 3)
        self.assertTrue(any("2 times" in r for r in reasons))
        self.assertTrue(any("overlaps" in r for r in reasons))


class Distortion(unittest.TestCase):
    def test_identical_text_has_zero_distance_and_keeps_every_word(self):
        result = distorsione.compare("Io ho scritto questo testo per voi.", "Io ho scritto questo testo per voi.", "it")
        self.assertEqual(result["js_distance"], 0.0)
        self.assertEqual(result["original_content_words_kept"], 1.0)

    def test_rewrite_moves_further_than_a_local_edit(self):
        original = "Io e Francesca carichiamo le foto dal bot e le vediamo sul filo, giorno per giorno."
        local = "Io e Francesca carichiamo le foto dal bot e le vediamo sul filo."
        rewrite = "La piattaforma consente un caricamento semplice e sicuro dei contenuti e una visualizzazione cronologica."
        near, far = distorsione.compare(original, local, "it"), distorsione.compare(original, rewrite, "it")
        self.assertLess(near["js_distance"], far["js_distance"])
        self.assertGreater(near["original_content_words_kept"], far["original_content_words_kept"])
        self.assertGreater(far["original"]["pronouns_per_100"], far["revised"]["pronouns_per_100"])


class CodexSessionRoles(unittest.TestCase):
    def test_writer_and_editor_are_prepared_without_a_fixed_model(self):
        import tomllib
        catalog = [{"model": "gpt-6-luna", "defaultReasoningEffort": "medium",
                    "supportedReasoningEfforts": [{"reasoningEffort": "medium"}]}]
        with tempfile.TemporaryDirectory() as directory:
            files, availability = launcher.codex_agents(Path(directory), catalog)
        rendered = {path.name: text for path, text in files.items() if text}
        for name in ("swissknife_writer.toml", "swissknife_editor.toml"):
            data = tomllib.loads(rendered[name])
            self.assertNotIn("model", data)
            self.assertTrue(data["developer_instructions"])
        self.assertEqual(availability["roles"]["writer"]["model"], "session")
        self.assertIn("writer", launcher.SHARED_SKILLS)


if __name__ == "__main__":
    unittest.main()
