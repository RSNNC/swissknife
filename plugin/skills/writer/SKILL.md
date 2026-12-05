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
2603.18161): it replaces about three times as many of the author's words as a human editor would; it
makes the text more positive and more "trustworthy"; it removes pronouns and adds adjectives, nouns and
conjunctions; it turns personal experience into expert and statistical arguments; it pulls the text
towards a neutral position; and it moves every text in the same direction, until they all sound alike.
Asking for "minimal edits" does not stop it. What did not distort was a model used for advice while the
person kept writing: the voice stayed theirs.

So writer never lets the model produce the voice. The author's words carry the text; the model points at
problems and makes the smallest local changes.

Read `references/difetti.md` first.

## Which mode

- **A text exists** (the author's, a colleague's, an old model draft): **revision**. The text is not
  rewritten; it receives local interventions.
- **No text exists yet**: **from the author's words**. The text is assembled from what the owner said
  or wrote about it, quoted verbatim. If the owner has not said it in their own words, ask them to, as
  they would say it aloud ("dimmelo come lo diresti a voce"); a page of facts without the owner's words
  can only produce model prose. Technical documentation with no voice (install steps, option lists) is
  revision of the existing material, or plain facts in the owner's terms.

## Revision

1. Delegate to the `editor` role (Claude Code: `swissknife:editor`; Codex: `swissknife_editor`, passing
   the session's own model when spawning) with the text path, the reader, the sources if any, the path
   of `references/difetti.md` and an output path for the proposals. It returns a JSON list of
   interventions: exact passage, replacement, defect, reason. Most sentences get none.
2. Run `python3 scripts/applica.py TEXT PROPOSALS.json OUT` . It applies only interventions whose passage
   is found exactly once, that do not overlap, and whose replacement is not longer than the passage plus a
   few words; it reports the rest.
3. Run `python3 scripts/distorsione.py TEXT OUT`: how far the result moved from the original (word
   distance, length, pronouns, adjectives, conjunctions, positive words). Read it; if the result moved
   far, look at which interventions did it.
4. Give the owner the interventions as a list (passage → replacement, why). They decide. Apply only what
   they accept, unless they asked you to apply everything.

## From the author's words

1. **Brief**, `references/brief.md`: the owner's words quoted verbatim, every passage that concerns this
   text; reader; genre; facts with their source; length. `python3 scripts/brief_check.py BRIEF.md` reports
   what is missing.
2. **Assemble** with the `writer` role (`swissknife:writer` / `swissknife_writer`): it orders and joins
   the owner's sentences, fixes typos and grammar, removes repetitions, adds the facts the reader needs in
   the owner's terms, and writes as little of its own as possible.
3. **Revise the assembly** as above, with the owner's words as the original: the editor marks where the
   draft departs from them.
4. Run `python3 scripts/distorsione.py OWNER_WORDS.txt TEXT` and report the share of the owner's words
   kept. Deliver the text, the list of what was added that the owner did not say, and the open questions.

## Rules that always hold

- The model gives advice and makes local changes; it does not rewrite a text from top to bottom.
- Never invent a fact, number, quote, customer or source; say exactly as much as the source.
- Keep the author's words, examples, first person, opinions and position. Do not make the text more
  positive, more neutral, more formal or longer.
- An additional judge from another model family only if the user asks and it is installed; never wait
  for one.
