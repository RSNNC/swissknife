# The defects of model prose, and what to do instead

These come from measurements of model-written and model-revised text (sources at the end). Together
they make a text recognisable and tiring; removing one while keeping the rest does not help. Use them
when writing and when reading a draft again. They are not a list of banned words: a banned word comes
back as a synonym.

## First: what a model must not bring in

These are the distortions measured when models write or revise (Abdulhai et al., arXiv 2603.18161,
§4.2-4.7). They are the reason writer keeps the author's words and only makes local changes.

- **The author's words replaced.** Word distance from the original about three times a human editor's.
  Keep the author's terms; a synonym is not an improvement.
- **More positive, more "trustworthy".** Positive words +37-54%, trust words +17-53%; human edits
  change them less than 5%. Do not reassure, do not praise, do not soften.
- **Fewer people, more nouns and adjectives.** Pronouns -31-61%, adjectives +33-87%, nouns +14-27%,
  coordinating conjunctions up to +88%. Keep "I", "we", "you" doing things; do not chain clauses with "and".
- **Personal reasons turned into generic ones.** More expert and statistical arguments, fewer personal
  ones. Keep the author's experience and examples as the reason.
- **Position pulled to neutral.** Essays without a position +69% with heavy model use. Keep the
  author's opinion at the strength they gave it.
- **Everything in the same direction.** Model revisions move all texts towards the same place, where no
  human text was. The test of a revision is how much of the author is left, not how polished it reads.
- **Longer is worse.** Completing or expanding moves meaning the most; even "minimal" requests move it.

## Over-explaining
- **Shows as:** announcing what comes next ("In this section we look at…", "Vediamo ora…"); closing
  with a recap of what was just said ("In short…", "In sintesi…", "Insomma"); spelling out the moral
  or the lesson; paraphrasing a sentence right after it ("in other words", "cioè"); defining terms the
  reader uses every day; a sentence that says what the next sentence is for.
- **Instead:** say the thing. A heading that states the point replaces the announcement; a table that
  proves the point does not need a sentence repeating it. Ask of each sentence: does the reader lose
  anything if it goes?

## Saying more than the source
- **Shows as:** absolute words the source does not support ("only", "every", "always", "never", "all",
  "solo", "ogni", "sempre", "mai", "tutti"); a condition dropped so a rule looks general ("commercial use
  requires a licence" when only selling copies does); a causal "so" or "because" joining two facts the
  source gives separately; an interpretation written as if it were in the source.
- **Instead:** state each claim with the scope the source gives it. A recommendation, an inference or a
  reading of the facts is welcome in a report, but it is written as such ("I propose", "this suggests",
  "my reading") and kept apart from the facts it rests on. Measured in the first tuning round: this was
  the most frequent fidelity error in both arms.

## No position
- **Shows as:** "on one hand… on the other" when a decision exists; balanced lists of pros and cons
  with no conclusion; recommendations hidden at the end.
- **Instead:** the recommendation, decision or finding goes first, with the reasons after it. If the
  honest answer is that there is not enough to decide, say that, and say what would decide it.

## Everything positive, limits hidden
- **Shows as:** drawbacks removed; risks softened into "challenges" or "opportunities"; features that
  are not ready described as if they were.
- **Instead:** limits, risks, what is not ready and open decisions stay visible, with who decides. So
  does the reach of the evidence: what was read but not run, claimed but not checked. When a text must
  be shorter than its source, these are the last things to cut.

## Nouns instead of verbs
- **Shows as:** "the payment takes place within a term of 60 days", "l'implementazione della
  soluzione consente l'ottimizzazione"; strings of nouns and adjectives; few pronouns.
- **Instead:** a subject who does something: "we pay within 60 days". An adjective stays only if it
  carries information the reader could check.

## Words of trust and feeling
- **Shows as:** powerful, seamless, robust, effortless, transparent, simple (said of oneself),
  fantastico, potente, in tutta tranquillità, senza pensieri.
- **Instead:** the fact that would make the reader conclude it themselves.

## Vague authorities and references
- **Shows as:** "experts say", "studies show", "gli esperti", "many users"; allusions instead of names.
- **Instead:** name the source (document, date, person, measurement) or drop the claim.

## Everything tidy
- **Shows as:** every thread closed, every question answered, no ambiguity left, a neat closing line.
- **Instead:** what is not decided or not true yet is written as such. Ending on the last useful fact
  is fine.

## Signature moves
- **Shows as:** "not only… but also"; "it's not X, it's Y"; lists of exactly three adjectives; the long
  dash used for a dramatic pause; rhetorical questions; headings written as slogans; "imagine…";
  "here's why"; "it is important to note"; motivational closings.
- **Instead:** plain statements. One of these, used once with a reason, is not a defect; the pattern is.

## Generic, interchangeable text
- **Shows as:** a paragraph that could sit on any product's page; "various cases", "several
  situations"; no names, numbers, dates.
- **Instead:** the specific plan, the figure, the date, the clause, the example from the sources.

## Italian: calques from English
- **Shows as:** impattare, fare la differenza, giocare un ruolo, supportare (for sostenere/aiutare),
  implementare (for fare/realizzare), "andare a + infinito" as filler, sentences built in English order.
- **Instead:** the Italian verb a careful Italian writer would use.

## Length
- **Shows as:** a text that grows at each revision; expansions that add balance and caveats nobody asked
  for. Completing or expanding a text is the operation that moves its meaning the most.
- **Instead:** add only what is missing; cut what the reader does not need.

## When revising someone else's text
Model revisions push every text in the same direction and replace the author's words three times more
than a human editor; even "minimal edits" instructions shift meaning. Keep the author's examples, terms
and conclusion; check after revising that the conclusion is unchanged.

## Sources
Abdulhai et al., arXiv 2603.18161 (revision distorts position, sentiment, lexicon, meaning); Russell et
al., arXiv 2604.03136 (themes over-explained, tidy plots, vague references); Chakrabarty, Laban, Wu,
CHI 2025, arXiv 2409.14509 (unnecessary exposition among seven defect types; targeted edits help);
Madler, arXiv 2609.15369 (commercial web text: neat, self-announcing structure); Reinhart et al., PNAS
2025 (nominalisations, participles, signature words); Guo et al., ACL 2025 (English accent in other
languages); Sourati et al., arXiv 2502.11266 (homogenisation). Details:
`/workspace/RSNNC/documenti/scrittura-ricerca-2026-12-05.md` on the maintainer's machine. These studies
cover English essays, fiction and web content; the genre rules here are editorial choices under test.
