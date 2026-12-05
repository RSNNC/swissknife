---
name: writer
description: >-
  Write or revise prose meant for other people — reports, documents, website and product page text,
  README files, store and press descriptions, letters, blog posts — so it reads like a skilled human
  wrote it: a stated position, concrete facts with sources, no over-explaining. Use whenever such a text
  is produced or revised, including the text of pages built during design work. Not for chat replies to
  the user, code, commit messages or code comments.
---

<!-- Managed by Swissknife. -->

# writer

Model-written prose fails as a whole, not through one defect: it explains what the reader already knows,
announces and recaps itself, avoids taking a position, turns everything positive, hides limits, swaps
verbs for nouns, cites vague authorities, ties every thread and sounds like every other model text. Most
of this starts upstream: a text without a position and without specific facts comes out generic however
it is polished. So the work starts with content, and form comes second.

Read `references/difetti.md` before writing and the profile for the genre in `references/generi.md`.

## Mode

- **New text** (or a text a model wrote earlier): follow the procedure below.
- **The author's own text** (the owner wrote it, or says it is theirs): do not rewrite. Return a list of
  interventions, each with the passage, the proposed change, and the reason. Keep formal fixes
  (spelling, punctuation, typos) apart from changes of meaning, and flag every change of meaning even
  when it touches one word. `scripts/modifiche.py ORIGINAL REVISED` describes how much changed; it is a
  description, not a limit.

## Procedure for a new text

1. **Brief, in the main conversation.** Fill `references/brief.md`. Quote the owner's own words between
   quotation marks and give the paths of the source files; do not paraphrase them, because paraphrase is
   where position and vocabulary get lost. Separate the goal, the decisions already taken and the open
   questions. If something that would change the text is missing — what to say, for whom, which facts —
   ask the owner now: the writing role cannot ask anyone.
2. **Check the brief.** Run `python3 scripts/brief_check.py BRIEF.md`. It reports missing fields and
   unreadable paths. It does not judge whether the content is enough; you do.
3. **Draft in a clean context.** Delegate to the `writer` role (Claude Code: `swissknife:writer`; Codex:
   `swissknife_writer`, passing the session's own model when spawning). Give it the brief path, the
   genre, the output path and the absolute paths of this skill's `references/difetti.md` and
   `references/generi.md`. It writes one draft and lists what it could not support.
   If the host has no such role, write the draft yourself from the brief and say so.
4. **Edit in a clean context.** Delegate to the `editor` role (`swissknife:editor` / `swissknife_editor`)
   with the draft, the brief, the sources, the same two reference paths, the absolute path of
   `scripts/conteggi.py` and an output path. It checks both directions — claims added without support,
   and necessary content lost — and proposes minimal interventions, or none. Apply the ones that hold.
5. **Observe.** Run `python3 scripts/conteggi.py TEXT.md` and look at the occurrences it lists. They are
   places to read again, not scores: a listed word can be right where it is.
6. **Deliver** the text, then, separately: what the editor changed and why, the claims that remain
   unverified, and the open questions for the owner.

An additional judge from another model family may be used only if the user asks and it is installed;
never wait for one.

## Rules that always hold

- Never invent a fact, number, quote, customer or source. What is missing becomes an open question.
- The reader is an adult who reads once. Do not explain what they can see or already know.
- Length follows content. Adding text to "enrich" it shifts its meaning; add only what is missing.
- Write in the language of the brief; in Italian, avoid calques from English (see `references/difetti.md`).
