---
name: writer
description: >-
  Write, correct or rewrite prose meant for other people — reports, documents, website and product page
  text, README files, store and press descriptions, letters, blog posts — in a chosen tone or in the user's
  own style taken from texts they indicate, without the habits models bring to writing: everything made
  emotional and neutral, nouns and adjectives instead of people doing things, personal reasons swapped for
  generic ones, facts invented or lost. Use whenever such a text is produced, corrected or rewritten,
  including the text of pages built during design work. Not for chat replies to the user, code, commit
  messages or code comments.
---

<!-- Managed by Swissknife. -->

# writer

When a model writes or rewrites a text, it distorts it in measurable ways (Abdulhai et al., arXiv
2603.18161, §4.1-4.7): its choice of words moves much further from the author's than a human revision
does; it uses more emotional words, positive, trusting and negative; it removes pronouns and adds
adjectives, nouns and conjunctions; it uses more expert and statistical arguments and fewer personal
ones; more essays end up neutral; and revisions move texts in a common direction. Asking for "minimal
edits" does not stop it. People who had generated less than 40% of their essay with the model, by their
own account, wrote essays like those of people without one. The study covers English argumentative
essays; using its findings for other genres and for Italian is our choice, not a measurement.

So the voice is never left to the model's default. In a new text or a rewrite it comes from the chosen
tone, or from texts the user wrote if they want their own style; in a correction it stays that of the
text. In every case the facts, the opinions with their strength and the reasons come from the material,
and nothing is invented. Keeping the user's words is a goal only in a correction.

Read `references/difetti.md` first.

## Before anything: the tone, and for an existing text what to do with it

Ask what the request does not already say, in one message, before writing; these are the only questions
asked first.

- **An existing text: correct it or rewrite it?** *Correct*: the text stays as its author wrote it and
  gets local fixes. *Rewrite*: the text is written badly, or not as wanted; its facts and opinions stay
  and the wording is new, in the chosen tone. "Fix the mistakes", "proofread" mean correct; "it is badly
  written", "make it better written", "redo it" mean rewrite; "revise it" alone does not say: ask. If
  nobody can answer, correct, and open the reply by saying that you corrected and that a rewrite is
  possible.
- **The tone.** Run `python3 scripts/tono.py get PROJECT GENRE`. If a tone is saved, use it without
  asking. If not, offer the choices of `references/toni.md` in one line each: colloquiale, diretto,
  sobrio, or **the user's own style**, for which they indicate one or more texts they wrote. Save it with
  `tono.py set` (`mio-stile --sample FILE` for their style; pasted samples go into a file first). Tell the
  user if it says the samples are short. Never choose their own style for them, nor take as samples texts
  they did not indicate. A correction needs no tone question: with none saved, use the one closest to
  the text for the checks.

## Which mode

- **A text exists** (the author's, a colleague's, an old model draft): **correction** or **rewrite**, as
  chosen above.
- **A text about the owner's own thoughts, decisions or story** (a post, a proposal, a licence's reasons,
  a letter): **from the author's words**. The content is what the owner already said or wrote
  about it, collected verbatim in the brief, and the facts in the sources; the wording follows the tone.
- **A text that presents a product or a project for what it is** (a website, a landing page, a README,
  store pages, documentation): **from the product**. The material is the codebase and its documents: what
  it does today, for whom, on what platforms, how it is installed, what it costs, what it does not do. The
  owner's words are used where they exist (issues, notes, the conversation) but are not required.

In every mode: beyond those questions, do not stop to ask the owner first. Collect the material yourself
(the conversation, issues, notes, docs, commit messages, the code) and deliver a complete, decent text
straight away.

## Interface texts: first whether, then how

For titles, subtitles, labels, help lines, status messages and empty states (genre "Interface texts" in
`references/generi.md`), alone or inside a page, decide which elements should exist before touching any
wording. This comes before a correction or a rewrite, and before delivering a new page.

1. Run `python3 scripts/controlli.py TEXT --tone TONE --interface`: it also reads headings and points at
   sentences about the interface itself.
2. Delegate the task `elements` to the `editor` role with the text path, the reader, what the reader sees
   around each element (the page, a screenshot or the component), the findings and an output path. **Do
   not tell it which transformation was asked** (first person, tone, language): knowing it, the editor
   looks for how to transform a sentence and stops asking whether it is needed. It returns, for every
   element, keep, remove or ask.
3. `remove` items go to the owner as removals of the element, with the space it takes in the page, not of
   its words only; when the owner asked you to apply everything, apply them. `ask` items join the open
   questions. Do not write a replacement for a removed element.
4. Only what stays is corrected, rewritten or transformed, passing the list to the editor.

## Correction

For interface texts, do the step above first.

1. Run `python3 scripts/controlli.py TEXT --tone TONE` (syntax, concision, prose, vocabulary).
2. Delegate to the `editor` role (Claude Code: `swissknife:editor`; Codex: `swissknife_editor`, passing
   the session's own model when spawning) with the text path, the reader, the tone, the sources if any,
   the output of `controlli.py`, the path of `references/difetti.md`, the keep/remove/ask list for
   interface texts, and an output path for the proposals. It returns a JSON list of interventions: exact passage, replacement, defect, reason. Most
   sentences get none.
3. Run `python3 scripts/applica.py TEXT PROPOSALS.json OUT`. It applies only interventions whose passage
   is found exactly once, that do not overlap, and whose replacement is not longer than the passage plus a
   few words; it reports the rest.
4. Run `python3 scripts/distorsione.py TEXT OUT`: how far the result moved from the original (word
   distance, length, pronouns, adjectives, conjunctions, positive words). Read it; if the result moved
   far, look at which interventions did it.
5. Give the owner the interventions as a list (passage → replacement, why). They decide. Apply only what
   they accept, unless they asked you to apply everything.

## Rewrite

1. Make a brief (`references/brief.md`) whose material is the text itself: list its facts, opinions,
   reasons, conditions and limits, one by one, with other sources if the user gave them. What is unclear
   or contradictory in the original goes to the open questions; do not settle it yourself.
2. Delegate the task `rewrite` to the `writer` role with the brief, the original, the genre, the tone and
   the samples if any. It writes a new text; it does not patch the old one.
3. Run `python3 scripts/fatti.py NEW --source ORIGINAL` (one `--source` per source, one `--sample` per
   style sample) and `python3 scripts/controlli.py NEW --tone TONE`. Restore a missing fact the reader
   needs, remove what no source says. The script sees numbers, links and names only: check the brief's
   list against the new text for the rest.
4. The editor reads the new text as in "Correction" step 2, with the original as the source of facts and
   opinions, not of wording. Apply with `applica.py`.
5. Deliver the new text, what was left out and why, and the open questions. The original stays in place
   unless the user asked to overwrite it. `distorsione.py` is not a goal here: the wording is meant to move.

## From the author's words, and from the product

1. **Brief**, `references/brief.md`: tone; genre (`references/generi.md`); reader; goal; the owner's
   words quoted verbatim, every passage that concerns this text, searched for in the conversation, the
   issues, the notes and the repository; facts, each with the file it comes from; length. For a text
   from the product, read the code and its documents yourself or with the research role, and list the
   facts with their file: features that exist today, platforms, install and download path, price,
   requirements, limits, what is planned (labelled as planned). `python3 scripts/brief_check.py BRIEF.md`
   reports what is missing.
2. **Find the gaps, without stopping.** Delegate the task `questions` to the `writer` role
   (`swissknife:writer` / `swissknife_writer`, passing the session's model in Codex) with the brief, the
   genre and the paths of `references/difetti.md`, `references/generi.md` and `references/toni.md`.
   Answer every item you can from the sources yourself and add it to the brief's facts. Do not send the
   rest to the owner now: they go with the finished text, as at most three short questions.
3. **Assemble** with the task `assemble`: the writer role turns the owner's points and the facts into a
   text in the chosen tone (with the samples, for the user's own style) and the shape of the genre. It
   adds no fact, opinion or reason.
4. **Check and revise.** Run `python3 scripts/controlli.py TEXT --tone TONE --max-words N` (add
   `--rename OLD=NEW` for names that changed) and `python3 scripts/fatti.py TEXT --source FILE` (every
   source, the owner's words included; `--sample` for style samples), then use the editor as in
   "Correction": it gets the findings, the brief's facts and the owner's words as the source of facts and
   opinions, and marks unsupported claims, opinions changed or lost, and the findings worth acting on. Apply with `applica.py`.
5. **Deliver.** Check that every claim has a fact in the brief or a passage of the owner's words. Deliver
   the text, the list of
   what was added that no source says (it should be empty), and the open questions (at most three, each
   saying which passage it would change). The text is complete without the answers: a missing fact is
   left out, not filled in or marked with a placeholder. If the owner answers, paste the answers verbatim
   under "Owner's answers" in the brief and assemble again.

## Rules that always hold

- A text is rewritten from top to bottom only when the user chose a rewrite.
- Never invent a fact, number, quote, customer or source; say exactly as much as the source.
- Keep the author's facts, examples, opinions, reasons and position: the tone changes the register, never
  the content or the strength of an opinion. In a correction keep their words too.
- A style sample gives style only: no fact, name, number, example or whole sentence of it enters the text.
- Do not make the text more positive or more neutral, and not more formal than the tone asks.
- An additional judge from another model family only if the user asks and it is installed; never wait
  for one.
