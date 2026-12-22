# Genre profiles

Editorial choices for the first version, to be confirmed by the blind comparison. Other genres (sales
pages, blog posts, long texts) follow the general rules until they get a profile.

## Public page (website, landing, README, store or press description)
- Open with what the reader gets or can do, in their terms; how it works comes after.
- Write for someone who reads once and may stop at any line: each paragraph stands on its own.
- Do not describe what the reader can see on the page (buttons, images, the layout itself).
- Every claim must be true of the product today; what is planned is labelled as planned.
- Limits and requirements (platforms, accounts, costs, what it does not do) are stated plainly and early
  enough that the wrong reader can leave.
- No slogans as headings unless the owner wrote them; headings say what the section contains.
- Store and press descriptions: the first sentence must work alone, because it is often the only one shown.

## Interface texts (titles, subtitles, labels, help lines, status messages, empty states)
- The unit is the element, not the sentence. For each one: who reads it, at what moment, what they already
  know from what they see (name, position, link, domain, the content below), what they do after reading it,
  and what they lose if it goes. If the answer is nobody or nothing, the element goes, with the space it takes.
- An element that describes the interface itself ("here you find…", "each entry leads to…", "a page for…",
  «qui trovi…», «ogni voce porta a…», «una pagina per…») is a defect to remove, not to rewrite. A page
  without that title is better than a page with a better-written one.
- It stays when it tells the reader something they cannot see and need now: what an action will do, a format
  or limit before the error, why a list is empty and how to fill it, what failed and how to fix it.
- A name the page needs to be recognised or navigated (page name, field label, button) stays, as a name.
  When a visible title goes, say so to who builds the page: `<title>` and the heading for assistive
  technology may still need the name.

## Report or document for decision-makers
- The answer first: the first lines say the conclusion or recommendation; then the two to four reasons;
  under each, the facts.
- Headings state the claim ("The three-year plan pays the agent almost twice the annual one"), not the
  topic ("Example").
- One section, one message; each section can be read alone.
- Numbers carry their source and their assumptions, preferably in a numbered table.
- What it means for the reader — what changes, what they must do, by when — is said once.
- Limits, risks and open decisions are visible, with who decides.
- Adult, dry register: clear to anyone, never childish; no exhortations.

## Announcement or blog post
- The first lines say what changed, for whom, and since when.
- The reader who wants to try it finds where and how: the address, how to get in, what it costs.
- The owner's reason for the change, in their words, is the part only they can give; keep it.
- No story, motivation or closing the owner did not tell.

## Product website, written from the codebase (to be understood, found and downloaded)
Source: Google Search Central (title links, snippets, SEO starter guide, helpful content, spam policies,
software app structured data), read on 06/12/2026.
- Every claim rests on a fact in the brief with its file: a feature that exists today, a platform, a
  requirement, a price, a limit. What is planned is labelled as planned or left out.
- The first screen says what the product is and does, for whom, in the words people would type to look
  for it ("editor per…", "app desktop per…"), then where to download it and on which systems.
- `<title>`: unique to the page, says what the page is, product name once at the start or the end with a
  separator. Google sets no length limit and truncates to the device width, so the words that matter go
  first. No lists of keywords, no "Home".
- Meta description: short, unique to the page, a description of it, not keywords. Google mostly builds the
  snippet from the page text, so the first paragraph matters more than the meta.
- Headings say what the section contains and help the reader find their way; Google gives no rule on how
  many or which order.
- Written for people, not for search engines: Google names writing to a word count and filling a page with
  keywords as warning signs, and treats many generated pages without added value as spam.
- Download and install are a section of their own: systems, file, size or requirements, the command or
  the button text, what the first launch does.
- Structured data (`SoftwareApplication`: name, applicationCategory, operatingSystem, downloadUrl,
  softwareVersion) is the builder's job; Google requires a rating or a review for the rich result and
  does not guarantee it: never invent ratings or reviews.
