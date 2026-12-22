---
name: writer
description: >-
  Write or revise prose meant for other people — reports, documents, website and product page text,
  README files, store and press descriptions, letters, blog posts — without the distortions models bring
  to writing: the author's words replaced, everything made positive and neutral, nouns and adjectives
  instead of people doing things, personal reasons swapped for generic ones, every text drifting the same
  way. Use whenever such a text is produced or revised, including the text of pages built during design
  work. Not for chat replies to the user, code, commit messages or code comments.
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

So writer never lets the model produce the voice. The material carries the text (the author's words, or
the facts of the product); the model points at problems and makes the smallest local changes.

Read `references/difetti.md` first.

## Before anything: the tone

The tone of voice is the one thing the owner chooses before the first draft. Run
`python3 scripts/tono.py get PROJECT GENRE`. If a tone is saved, use it without asking. If not, ask the
owner once, with the three tones of `references/toni.md` in one line each (colloquiale, diretto, sobrio),
then save the answer with `tono.py set`. This is the only question asked before writing. If the owner
already said the tone in the request, save it and do not ask.

## Which mode

- **A text exists** (the author's, a colleague's, an old model draft): **revision**. The text is not
  rewritten; it receives local interventions.
- **A text about the owner's own thoughts, decisions or story** (a post, a proposal, a licence's reasons,
  a letter): **from the author's words**. The text is assembled from what the owner already said or wrote
  about it, quoted verbatim, and from the facts in the sources.
- **A text that presents a product or a project for what it is** (a website, a landing page, a README,
  store pages, documentation): **from the product**. The material is the codebase and its documents: what
  it does today, for whom, on what platforms, how it is installed, what it costs, what it does not do. The
  owner's words are used where they exist (issues, notes, the conversation) but are not required.

In every mode: do not stop to ask the owner first. Collect the material yourself (the conversation,
issues, notes, docs, commit messages, the code) and deliver a complete, decent text straight away.

## Interface texts: first whether, then how

For titles, subtitles, labels, help lines, status messages and empty states (genre "Interface texts" in
`references/generi.md`), alone or inside a page, decide which elements should exist before touching any
wording. This comes before a revision, and before delivering a new page.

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
4. Only what stays is revised or transformed, passing the list to the editor.

## Revision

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
3. **Assemble** with the task `assemble`: the writer role builds the text from the owner's sentences and
   the facts, in the chosen tone and the shape of the genre, fixes typos and grammar, and writes as little
   of its own as possible.
4. **Check and revise.** Run `python3 scripts/controlli.py TEXT --tone TONE --max-words N` (add
   `--owner OWNER_WORDS.txt` when there are owner's words, `--rename OLD=NEW` for names that changed),
   then revise as above: the editor gets the findings, the brief's facts and the owner's words as the
   original, and marks unsupported claims, departures from the owner's words and the findings worth acting
   on. Apply with `applica.py`.
5. **Measure and deliver.** With owner's words, run `python3 scripts/distorsione.py OWNER_WORDS.txt TEXT`.
   For a text from the product, `distorsione.py` has no original to compare with: report the
   `controlli.py` counts and check that every claim has a fact in the brief. Deliver the text, the list of
   what was added that no source says (it should be empty), and the open questions (at most three, each
   saying which passage it would change). The text is complete without the answers: a missing fact is
   left out, not filled in or marked with a placeholder. If the owner answers, paste the answers verbatim
   under "Owner's answers" in the brief and assemble again.

## Rules that always hold

- The model gives advice and makes local changes; it does not rewrite a text from top to bottom.
- Never invent a fact, number, quote, customer or source; say exactly as much as the source.
- Keep the author's words, examples, first person, opinions and position, adapted to the chosen tone:
  the tone changes the register, never the content or the strength of an opinion. Do not make the text
  more positive or more neutral, and not more formal than the tone asks.
- An additional judge from another model family only if the user asks and it is installed; never wait
  for one.
