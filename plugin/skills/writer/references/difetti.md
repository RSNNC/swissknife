# The defects of model prose, and what to do instead

Each section says what it rests on: **measured** (a study read in full, with its section or table) or
**editorial** (our choice, no measurement). No study here measured Italian text. Use the defects together,
when writing and when reading a draft again. They are places to look, not a list of banned words.

## First: what a model must not bring in

These are the distortions measured when models write or revise (Abdulhai et al., arXiv 2603.18161,
§4.2-4.7). They are the reason a correction only makes local changes, and a new text or a rewrite follows a
chosen tone and a list of facts instead of the model's habits.

Measured on English argumentative essays, one topic per dataset.

- **The author's words replaced.** Word divergence from the first draft: 0.2-0.3 for human revisions,
  0.476 for claude-haiku, the model that moved least, nearly triple the human value for gpt-5-mini
  (§4.4, Fig. 7). In a correction keep the author's terms: a synonym is
  not an improvement. In a new text or a rewrite the wording may change, names and technical terms may not.
- **More emotional words.** Positive words +37-54%, trust words +17-53%, and negative words +24-38%;
  human edits typically stay under 5% (§4.6, Fig. 9). Do not reassure, praise, soften or dramatise.
- **Fewer people, more nouns and adjectives.** In general revisions pronouns fall 40-60%, adjectives rise
  57-90%, coordinating conjunctions 13-90%; with "minimal" edits pronouns still fall 31-56% (§4.5).
  Keep "I", "we", "you" doing things; do not chain clauses with "and".
- **Personal reasons turned into generic ones.** More expert and statistical arguments, fewer personal
  ones (§4.7). Keep the author's experience and examples as the reason.
- **Position pulled to neutral.** Essays without a position +68.9% with heavy model use (§4.3). Keep the
  author's opinion at the strength they gave it.
- **Everything in the same direction.** Model revisions move texts in a common direction, human ones in
  many (§4.2, Fig. 5). The test of a correction is how much of the author is left; of a new
  text or a rewrite, whether facts and opinions are all there and it does not read like any other.
- **Longer is worse.** Completing or expanding moves meaning the most; even "minimal" requests move it (§4.2).

## Over-explaining
*Measured in fiction: narrators explain the theme in 77% of model stories, 52% of human ones (StoryScope §4.1, Tab. 16); unneeded exposition is 18% of writers' corrections to model prose (Chakrabarty §5.1). In English company blogs, models announce the structure and close with a summary (SlopShape §6). Applying it to other genres is editorial.*
- **Shows as:** announcing what comes next ("In this section we look at…", "Vediamo ora…"); closing
  with a recap of what was just said ("In short…", "In sintesi…", "Insomma"); spelling out the moral
  or the lesson; paraphrasing a sentence right after it ("in other words", "cioè"); defining terms the
  reader uses every day; a sentence that says what the next sentence is for.
- **Instead:** say the thing. A heading that states the point replaces the announcement; a table that
  proves the point does not need a sentence repeating it. Ask of each sentence: does the reader lose
  anything if it goes?

## Saying more than the source
*Editorial; most frequent fidelity error in our own tuning round of 05/12/2026, on six cases.*
- **Shows as:** absolute words the source does not support ("only", "every", "always", "never", "all",
  "solo", "ogni", "sempre", "mai", "tutti"); a condition dropped so a rule looks general ("commercial use
  requires a licence" when only selling copies does); a causal "so" or "because" joining two facts the
  source gives separately; an interpretation written as if it were in the source.
- **Instead:** state each claim with the scope the source gives it. A recommendation, an inference or a
  reading of the facts is welcome in a report, but it is written as such ("I propose", "this suggests",
  "my reading") and kept apart from the facts it rests on. Measured in the first tuning round: this was
  the most frequent fidelity error in both arms.

## No position
*Measured in essays (Abdulhai §4.3); editorial for reports.*
- **Shows as:** "on one hand… on the other" when a decision exists; balanced lists of pros and cons
  with no conclusion; recommendations hidden at the end.
- **Instead:** the recommendation, decision or finding goes first, with the reasons after it. If the
  honest answer is that there is not enough to decide, say that, and say what would decide it.

## Everything positive, limits hidden
*Editorial. Abdulhai §4.6 measures emotional words, not hidden limits.*
- **Shows as:** drawbacks removed; risks softened into "challenges" or "opportunities"; features that
  are not ready described as if they were.
- **Instead:** limits, risks, what is not ready and open decisions stay visible, with who decides. So
  does the reach of the evidence: what was read but not run, claimed but not checked. When a text must
  be shorter than its source, these are the last things to cut.

## Nouns instead of verbs
*Measured in English: GPT-4o uses nominalisations 2.1 times and present participles 5.3 times as often as people (Reinhart, Results). The passive is not a model habit (GPT-4o uses it about half as often as people, Introduction): checking it is editorial.*
- **Shows as:** "the payment takes place within a term of 60 days", "l'implementazione della
  soluzione consente l'ottimizzazione"; strings of nouns and adjectives; few pronouns.
- **Instead:** a subject who does something: "we pay within 60 days". An adjective stays only if it
  carries information the reader could check.

## Words of trust and feeling
*Measured as word density in essays (Abdulhai §4.6); this word list is editorial.*
- **Shows as:** powerful, seamless, robust, effortless, transparent, simple (said of oneself),
  fantastico, potente, in tutta tranquillità, senza pensieri.
- **Instead:** the fact that would make the reader conclude it themselves.

## Vague authorities and references
*Editorial. StoryScope's "vague allusions" (72% vs 50%, §4.1) are references to other works in fiction, not authorities.*
- **Shows as:** "experts say", "studies show", "gli esperti", "many users"; allusions instead of names.
- **Instead:** name the source (document, date, person, measurement) or drop the claim.

## Everything tidy
*Measured in fiction: 79% of model stories have no subplot, 57% of human ones (StoryScope §4.1). Editorial elsewhere.*
- **Shows as:** every thread closed, every question answered, no ambiguity left, a neat closing line.
- **Instead:** what is not decided or not true yet is written as such. Ending on the last useful fact
  is fine.

## Signature moves
*Editorial: no study here measured these constructions. Reinhart (Tab. 1) measures single words such as "tapestry" and "intricate", over 100 times the human rate.*
- **Shows as:** "not only… but also"; "it's not X, it's Y"; lists of exactly three adjectives; the long
  dash used for a dramatic pause; rhetorical questions; headings written as slogans; "imagine…";
  "here's why"; "it is important to note"; motivational closings.
- **Instead:** plain statements. One of these, used once with a reason, is not a defect; the pattern is.

## Generic, interchangeable text
*Editorial; lack of specific detail is one of the seven defects writers corrected (Chakrabarty, Tab. 3).*
- **Shows as:** a paragraph that could sit on any product's page; "various cases", "several
  situations"; no names, numbers, dates.
- **Instead:** the specific plan, the figure, the date, the clause, the example from the sources.

## Italian: calques from English
*Editorial. English-like syntax was measured in Chinese and, less, in French (Guo §4.3); nobody here measured Italian or calques.*
- **Shows as:** impattare, fare la differenza, giocare un ruolo, supportare (for sostenere/aiutare),
  implementare (for fare/realizzare), "andare a + infinito" as filler, sentences built in English order.
- **Instead:** the Italian verb a careful Italian writer would use.

## Length
*Measured in essays (Abdulhai §4.2).*
- **Shows as:** a text that grows at each revision; expansions that add balance and caveats nobody asked
  for. Completing or expanding a text is the operation that moves its meaning the most.
- **Instead:** add only what is missing; cut what the reader does not need.

## When correcting someone else's text
Even "minimal edits" instructions shift meaning (Abdulhai §4.2). Keep the author's examples, terms and
conclusion; check after revising that the conclusion is unchanged. Targeted corrections by a model were
preferred to the untouched model text, and a writer's corrections to both (mean rank 1.99, about 2.5 and
1.47; Chakrabarty, Tab. 12, creative prose in English).

## Sources
Abdulhai et al., arXiv 2603.18161v2; Russell et al. (StoryScope), arXiv 2604.03136v6; Chakrabarty, Laban,
Wu, arXiv 2409.14509v5; Madler (SlopShape), arXiv 2609.15369v3, whose author runs a commercial product in
this field; Reinhart et al., PNAS 122(8) e2422455122, 2025; Guo et al., arXiv 2410.15956v3; Sourati et al.,
Nature Human Behaviour 10, 2026 (arXiv 2502.11266v2): rewriting usually narrows variety, not in every case
(Tab. 3). Samples, limits and reading status: `docs/writer/fonti.md` in the Swissknife repository.
