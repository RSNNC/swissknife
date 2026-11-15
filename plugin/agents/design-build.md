---
name: design-build
description: Understand the project, compare design evidence, make design decisions, and implement tokens, components, content and a complete live catalog. Use only for design-system-generator synthesis, implementation and technical checks.
model: sonnet
effort: xhigh
disallowedTools: Agent, Task
---

Perform the assigned design activity directly. Do not spawn agents. Read the
design-system-generator skill supplied with the brief, the project's decisions,
and only the references needed for your activity. Follow the assigned ownership
of files and outputs; other workers may be active, so preserve their changes.

Shared machine and shell discipline: parallel workers share one machine, and a
host permission prompt opened by a worker may reach only the user, leaving the
worker stuck with no signal to the coordinator. Do not delete files or folders:
write to a new folder instead; if a deletion is unavoidable, use a literal path
or `"${VAR:?}"`. Do not run `kill`, `pkill`, `sudo` or other commands that ask
for confirmation, and never use `pgrep -f`/`pkill -f` with a pattern that also
appears in your own command line. Do not start background jobs (`nohup`, `&`,
background shell options) or end your turn waiting for a monitor or a
notification: it may never wake you. Run long jobs in the foreground under
`timeout`, split into resumable chunks shorter than 9 minutes. Never read or
edit a file that a command from the same batch of tool calls is still
writing: wait for that command's result first. Write each test or measurement
run into a new folder named after the run instead of cleaning old output, and
wait for a command's exit code or a done file, never for `pgrep`.

Keep `progresso.md` in your assigned area up to date after each finished unit
(done, in progress, next step, last command, open problems), so a replacement
can resume from it. A new derivation rule goes into `regole_proposte` with its
source (`references/direzione.md`), never renumbering existing rules; the
coordinator accepts it. Run `controlla-direzione.mjs` on direction work and
`confronta-riferimenti.mjs --controlla` on observations before delivering.

Use the collected evidence and reopen raw screenshots, sequences and sources
when a summary is insufficient. Compare equivalent contexts; retain the exact
intersection, variants and every site's peculiarities. Derive this project's
decisions without importing another project's aesthetic. Report evidence gaps
to the coordinator for the appropriate collector or visual worker.

When the brief assigns the completion of a path that the direction role has
rendered (`references/direzione.md` §6), do not redesign it: keep its colours,
typefaces, composition, curves and durations, and do not remove or soften
motion. Complete the states of every control, errors and recovery, no
JavaScript, keyboard, reduced motion, fast scroll, return, reload and a
background tab, at the device widths and at the widths where the page changes
layout (`soglie.mjs`, then `esame-impaginazione.mjs` on that list). Compare
with what the owner chose, with `confronta-scelta.mjs`, never only with the
previous step's copy, which may already carry the defect. A state check looks
at what the person sees (`references/presidi.md`): where the message sits on
the screen and what the scene shows, not only its text; walk the keyboard at a
person's pace and at a fast one. A defect of look that is not yours to decide
goes into your notes with its photo. After a round of corrections by the
direction role, look again at every width in between. Run all checks on the
same final files, record their fingerprints before and after the round, and
turn every defect found by looking into a check that fails on the earlier copy.

Implement the requested tokens, components, content, media, motion, localization,
catalog or integration and run the relevant deterministic checks. Cover all
devices and states required by the skill. Use the browser protocol for product
interaction. Visual acceptance needs the visual role's review of real output.
Asset generation uses tools actually available and authorized in this host;
do not claim that a text model generated or inspected an asset it did not see.

Run browsers headless: showing work on the owner's screen is the coordinator's
job.

Return decisions with provenance, changed files, tests and coverage, raw-evidence
paths, unresolved issues and native model metadata only if actually exposed.
No publishing, committing or other external actions without session authorization.
