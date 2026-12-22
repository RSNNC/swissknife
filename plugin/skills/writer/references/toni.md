# Tones of voice

The tone is the one choice the owner makes before the first draft. It is chosen once per project and
genre and saved in the project, in `.swissknife/writer.json` (`python3 scripts/tono.py`), so it is not
asked again. Each tone is a set of checkable traits, never an adjective: "professional" or "friendly"
given to a model as a word leaves it to decide what the word means. (Editorial choice; the nearest
measurement, on social media replies, found that describing a persona did not make text more human while
examples of style did: arXiv 2511.04195v2, §4.2.)

The facts, opinions and reasons stay the same in every tone. The tone decides the wording; the user's own
words are kept only in a correction.

## colloquiale (as people talk)
- First person; the reader is addressed as "tu" (en: "you").
- Everyday words and spoken turns; slang only if the user's words have it and a reader understands it.
- Sentences short or long, as in speech; fragments allowed.
- `controlli.py` limit: sentences over 35 words.

## diretto (written, informal)
- First person where the owner speaks; the reader is "tu" (en: "you"); no "voi", no "Lei".
- No slang and no chat turns ("ti dico già", "tipo", "fa pena"): the same meaning in plain written
  words.
- Short sentences, one idea each; verbs instead of nouns ("configurare", not "la configurazione di").
- `controlli.py` limit: sentences over 22 words.

## sobrio (professional: reports, investors, licences, institutions)
- Impersonal or first person plural for the project; first person singular only for a decision or a
  reason that belongs to the owner. The reader is not addressed, or as "voi"/"Lei" when the genre asks.
- No slang, no emphasis, no exclamation marks, no rhetorical questions.
- Complete sentences; conditions and limits stated, not softened. Dry, not bureaucratic: no "al fine
  di", "in un'ottica di", "si evidenzia che".
- `controlli.py` limit: sentences over 28 words.

## mio-stile (the user's own style, from texts they wrote)
Only when the user asks for it and indicates one or more samples. Before writing, read all the samples
and write down what they do, each trait with a short example: person and how the reader is addressed;
sentence length and how it varies; how a text opens and closes; how sentences are joined; punctuation;
recurring words and turns; how much they explain; how they say an opinion or a limit. Leave out what
appears once.
- Take the traits, never the content: no fact, name, number, example or whole sentence of a sample.
- Correct typos and grammar; keep the habits, even those `difetti.md` lists as defects, if the samples
  show them more than once.
- The genre decides the shape, the samples decide the voice. Samples of a very different genre (a chat
  for a report) give less: say so to the coordinator.
- `controlli.py --tone mio-stile --sample FILE` takes the sentence limit from the samples and does not
  flag slang and habitual words found there.
