#!/usr/bin/env python3
"""Functional routing checks: actual hook output, no model calls or telemetry."""
import json
import os
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "plugin" / "scripts"))
from prompt_signals import classify_prompt
from research_policy import routing_context


def hook(runtime, data):
    env = dict(os.environ)
    env.pop("PLUGIN_ROOT", None)  # Exercise launcher/project skill paths here.
    result = subprocess.run([
        sys.executable, str(ROOT / "plugin" / "scripts" / "research_policy.py"),
        "--runtime", runtime, "--event", "prompt",
    ], input=json.dumps(data), text=True, capture_output=True, check=True, env=env)
    return json.loads(result.stdout)["hookSpecificOutput"]["additionalContext"] if result.stdout else ""


class PromptRouting(unittest.TestCase):
    def test_fresh_codex_workers_receive_explicit_fork_policy(self):
        for runtime in ("claude", "codex"):
            contexts = [routing_context(runtime)]
            for prompt in ("Fai una ricerca sul web", "Rifai il layout", "Fai una ricerca e rifai il layout"):
                contexts.append(hook(runtime, {"prompt": prompt}))
            for context in contexts:
                self.assertEqual(context.count('fork_turns: "none"'), int(runtime == "codex"))

    def test_clarification_variants_in_both_languages_load_previous_reply_guidance(self):
        for runtime in ["claude", "codex"]:
            for prompt in ["Non ho capito", "non mi è chiaro", "non ci arrivo", "spiegami",
                           "spiegami meglio", "me lo rispieghi?", "in parole semplici",
                           "cosa significa retention?", "cos’è una API?", "I don't understand",
                           "I don’t get it", "I'm lost", "explain this", "clarify",
                           "break it down", "walk me through it", "plain English",
                           "explain in simpler terms", "what does retention mean?"]:
                with self.subTest(runtime=runtime, prompt=prompt):
                    context = hook(runtime, {"prompt": prompt})
                    self.assertIn("[swissknife explanation: matched]", context)
                    self.assertIn("most recent assistant reply", context)
                    self.assertIn("prerequisite concepts", context)
                    self.assertNotIn("[swissknife research: matched]", context)

    def test_broad_worldwide_research_requires_distinct_queries_and_workers(self):
        for runtime, family in [("claude", "Haiku"), ("codex", "Luna")]:
            for prompt in ["Sistema xyz e fai una ricerca in merito, broad, worldwide",
                           "Please research xyz globally", "Conduct broad research on xyz",
                           "Cerca informazioni su xyz a livello mondiale"]:
                with self.subTest(runtime=runtime, prompt=prompt):
                    context = hook(runtime, {"prompt": prompt})
                    self.assertIn("latest " + family, context)
                    self.assertIn("at least three", context)
                    self.assertIn("different search queries", context)
                    self.assertIn("geographic scope", context)

    def test_ordinary_prompts_negations_examples_and_internal_messages_are_silent(self):
        prompts = ["Implementa il form", "Run the tests", "Research completed yesterday",
                   'Aggiungi il trigger "spiegami"', "Aggiungi ‘non ho capito’ ai trigger",
                   "Non fare una ricerca sul web", "Don't do research", "Do not explain this",
                   "Non voglio che tu fai una ricerca", "Modifica research.md ed explain.py",
                   "Aggiorna swissknife-explain e research-policy.py", "Research-policy.py va aggiornato",
                   '> non ho capito\nAggiorna la lista.', '```\nexplain this\n```',
                   '<task-notification>fai una ricerca</task-notification>']
        for runtime in ["claude", "codex"]:
            for prompt in prompts:
                with self.subTest(runtime=runtime, prompt=prompt):
                    self.assertEqual(hook(runtime, {"prompt": prompt}), "")
            self.assertEqual(hook(runtime, {"prompt": "spiegami", "isMeta": True}), "")
            self.assertEqual(hook(runtime, {"prompt": "research xyz", "agent_type": "worker"}), "")

    def test_design_work_loads_the_design_system_skill_in_both_runtimes(self):
        prompts = ["sistema l'impaginazione della home", "aggiungi un popup di conferma",
                   "controlla su tutti i device", "manca l'animazione", "rendilo più elegante",
                   "Fammi il design system completo", "Fix the layout on mobile",
                   "the button looks off", "Rifai la UI della dashboard", "make it more elegant"]
        for runtime, load in [("claude", "Skill tool (swissknife:design-system-generator)"),
                              ("codex", ".agents/skills/design-system-generator/SKILL.md")]:
            for prompt in prompts:
                with self.subTest(runtime=runtime, prompt=prompt):
                    context = hook(runtime, {"prompt": prompt})
                    self.assertIn("[swissknife design: matched]", context)
                    self.assertIn(load, context)
                    self.assertNotIn("[swissknife research: matched]", context)

    def test_design_signal_ignores_file_names_quotes_negations_and_other_work(self):
        for prompt in ["Modifica button.js e layout.py", "Aggiorna `layout.css`", "Run the tests",
                       "Non toccare l'interfaccia, sistema solo il backend", "Don't touch the UI",
                       'Aggiungi il trigger "popup"', "Pusha la nuova versione", "Implementa il form"]:
            with self.subTest(prompt=prompt):
                self.assertFalse(classify_prompt(prompt)["design"])
                self.assertNotIn("[swissknife design: matched]", hook("claude", {"prompt": prompt}))
        self.assertEqual(hook("claude", {"prompt": "sistema il layout", "agent_type": "worker"}), "")
        self.assertEqual(hook("claude", {"prompt": "<task-notification>sistema il layout</task-notification>"}), "")

    def test_design_and_research_can_be_requested_together_and_fallback_names_the_skill(self):
        context = hook("claude", {"prompt": "Fai una ricerca sui vincitori Webby e poi rifai il layout"})
        self.assertIn("[swissknife research: matched]", context)
        self.assertIn("[swissknife design: matched]", context)
        for runtime in ["claude", "codex"]:
            self.assertIn("design-system-generator", routing_context(runtime))

    def test_negation_is_local_and_both_workflows_can_be_requested_together(self):
        for prompt in ["Non fare una ricerca; spiegami il risultato precedente",
                       "Don't do research; explain this", "Spiegami la ricerca su xyz",
                       "Spiegami come fare una ricerca", "Explain how to do research",
                       "Explain why you conduct research"]:
            signals = classify_prompt(prompt)
            self.assertTrue(signals["explanation"])
            self.assertFalse(signals["research"])
        for prompt in ["Non ho capito. Fai una ricerca sul web worldwide e spiegami meglio",
                       "Look up xyz worldwide and explain it in simpler terms"]:
            context = hook("codex", {"prompt": prompt})
            self.assertIn("[swissknife research: matched]", context)
            self.assertIn("[swissknife explanation: matched]", context)
        self.assertFalse(classify_prompt("Do research on xyz, not worldwide")["wide"])

    def test_unlisted_wording_retains_semantic_fallback_without_per_prompt_injection(self):
        self.assertEqual(hook("codex", {"prompt": "调查一下这个框架的最新资料"}), "")
        self.assertIn("Recognize requests beyond", routing_context("codex"))
        payload = {"prompt": "non ho capito"}
        self.assertEqual(hook("codex", payload), hook("codex", payload))


if __name__ == "__main__":
    unittest.main(verbosity=2)
