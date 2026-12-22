# Tones of voice

The tone is the one choice the owner makes before the first draft. It is chosen once per project and
genre and saved in the project, in `.swissknife/writer.json` (`python3 scripts/tono.py`), so it is not
asked again. Each tone is a set of checkable traits, never an adjective: "professional" or "friendly"
given to a model as a word leaves it to decide what the word means. (Editorial choice; the nearest
measurement, on social media replies, found that describing a persona did not make text more human while
examples of style did: arXiv 2511.04195v2, §4.2.)

The owner's words stay the material in every tone. The tone decides how they are adapted.

## colloquiale (as the owner talks)
- First person; the reader is addressed as "tu" (en: "you").
- The owner's slang and spoken turns are kept where a reader understands them.
- Sentences may be short or long as the owner's are; fragments allowed.
- `controlli.py` limit: sentences over 35 words.

## diretto (written, informal)
- First person where the owner speaks; the reader is "tu" (en: "you"); no "voi", no "Lei".
- No slang and no chat turns ("ti dico già", "tipo", "fa pena"): the owner's meaning, in written words
  that are still theirs.
- Short sentences, one idea each; verbs instead of nouns ("configurare", not "la configurazione di").
- `controlli.py` limit: sentences over 22 words.

## sobrio (professional: reports, investors, licences, institutions)
- Impersonal or first person plural for the project; first person singular only for a decision or a
  reason that belongs to the owner. The reader is not addressed, or as "voi"/"Lei" when the genre asks.
- No slang, no emphasis, no exclamation marks, no rhetorical questions.
- Complete sentences; conditions and limits stated, not softened. Dry, not bureaucratic: no "al fine
  di", "in un'ottica di", "si evidenzia che".
- `controlli.py` limit: sentences over 28 words.
