# Reasonance Framework — Product & Concept (draft v0, TO RED-TEAM)

> Written **2026-07-17**. This is the **product/concept** doc — the WHAT & WHY. The HOW (pipeline, loop
> mechanics, Praxis mapping, token stack, guardrail internals) lives in [`spec.md`](./spec.md).
> **Single source of truth:** this doc owns the concepts, the guarantees and the vocabulary; the spec
> links here and never redefines them.
>
> **Provenance & reframe.** This descends from `reasonance-next/docs/product/reasonance-framework.md`
> (Italian), which framed the framework as a **built-in switch inside the IDE**. That framing is
> **superseded**: the framework is now the **first add-on**, delivered via the marketplace and running
> against `@reasonance/addon-contract`. The *content* below (the experience, the guarantees, the
> concepts) is kept; the *delivery* (built-in → add-on) is updated. English, because the framework is
> model-facing and built for an international market.

## 1. In one sentence

Reasonance Framework is an **add-on**. Install and enable it, and Reasonance stops being a chat that
builds what you ask step by step, and becomes a **site foreman**: it takes your goal, breaks it into
verifiable **work packages**, shows them to you, and — after your go — builds them one at a time,
checking each before moving on. The switch is **yours**; what stays invisible is the internal machinery
— you see the work packages and the results, never the gears.

> **Vocabulary:** a **work package (WP)** is the unit of work (the old doc's «tappa»). It maps to a
> Praxis _stage boundary_: it starts fresh from a dossier and closes only once verified.

## 2. The experience (what the user sees and does)

- **Enable.** Enabling the add-on is a **global** switch. On top of that, the framework offers a
  **per-chat toggle** (each add-on may or may not — the framework does): whether it drives that chat,
  changeable until you send the first message, then fixed for that chat (the fixed-model-per-chat
  pattern). The toggle is a standard Reasonance switch — **visually identical** to the native ones, and
  (like every add-on's UI) **WCAG 2.2 AA 100% compliant**.
- **Start.** Describe what you want. The framework replies with a **plan in plain language**: the work
  packages in order, and for each, what will be ready and testable at its end. You approve the plan
  **once**; from there the work packages run on their own.
- **During.** The chat shows per-WP progress — "WP 3 of 7: contact form — verified ✓" — not the
  technical detail (available to whoever turns on "technical action details"). Each completed WP
  produces something you can **try right away** in the preview.
- **Try and react.** Whenever you want — not when the machine decides — you open the preview and use
  what's there. If something's off, you say so. That feedback **doesn't evaporate**: it becomes a
  **change request recorded against the plan**, and the framework reopens the right WP. This resolves a
  historical ambiguity: your judgment is **not** a gate that blocks every WP (you'd be the bottleneck),
  it's an **asynchronous acceptance** that can reopen what was already closed.
- **Stop.** Pause and Stop always work: the framework closes the current WP cleanly, or rolls back to
  the last good WP. Never a half-done state.
- **Spend.** You see consumption **per WP** — the framework spends more than a plain chat (it restarts
  fresh each WP and "looks at" the interfaces it produces), and that must be visible, never a surprise.

## 3. The invisible guarantees (what it promises, without showing it)

1. **Every WP starts fresh.** Whoever builds WP 5 doesn't drag along the confusion of the first four:
   they get a curated **dossier** (what was done, which decisions were made, what later WPs expect) plus
   the project on disk. No tired memory.
2. **A WP closes only if verified — twice.**
   (a) _Automatic verification_: **all** tests pass — including earlier WPs', so WP 5 can't silently
   break WP 1 — plus lint and the machine-measurable accessibility checks.
   (b) _Perceptual verification_ (for interfaces): the model **actually looks at and uses** what it
   built — renders it, navigates, clicks, fills, tries the empty/error/dark states — and judges it
   against the approved design direction, not its own taste of the moment.
3. **Your acceptance is the third verification** — the one that closes the _work_, not the WP — and
   flows through the change-request log (§2, "Try and react").
4. **Everything is versioned inside the project.** Each closed WP is a restore point. No remote account
   needed: the history lives in the project folder. _(Today projects aren't versioned: the framework,
   when on, initializes versioning in the folder — invisible, local.)_
5. **Discoveries that contradict prior decisions don't break the plan.** If WP 6 finds that a WP 2
   choice was wrong — or you find it while testing — the contradiction goes through **change control**:
   the plan updates in a declared way, neither ignoring the problem nor starting over.
6. **The builder is kept honest by automatic guardians.** Deterministic checks block the models' known
   vices: saying "done" without green checks, claiming to have read files it never read, editing a file
   on a stale version, caving to a "you're right" without verifying. These are machine rules, not model
   promises.

## 4. The minimal concepts

Each concept has **one** definition and **one** owner. If a concept doesn't serve to explain the
experience (§2) or the guarantees (§3), it doesn't exist.

| Concept | Definition | Owner |
|---|---|---|
| **Switch** | The user's choice to use the framework: global enable (add-on lifecycle) + a per-chat toggle the framework offers (a design-system switch, identical to native), fixed at the first message | Settings + contract |
| **Plan** | The ordered list of work packages with each one's closing criteria, approved by the user; a file in the project, changeable only via change control | Protocol |
| **Work package (WP)** | The unit of work: starts fresh from a dossier, closes only once verified (automatic + perceptual) | Protocol |
| **Dossier** | What one WP leaves the next: what exists, decisions made, constraints for whoever comes after, state of design and tests | Protocol |
| **Three-level verification** | Automatic + perceptual close the _WP_; the user's acceptance closes the _work_ | Protocol |
| **Change request** | A user's feedback or a discovered contradiction, recorded against the plan; the only way the plan changes | Protocol |
| **Guardians** | The deterministic checks that keep the builder honest (§3.6) | Engine |
| **Engine** | The implementation that runs protocol + guardians on a given transport (CLI, API-direct); each transport has its engine, the protocol is the same. **Lives in the add-on**, speaking to the IDE only through `@reasonance/addon-contract` | Add-on code |

## 5. What it is NOT

- **Not the normal chat.** That stays, identical, with the framework off. Two modes, equal standing,
  forever.
- **Not the multi-model orchestration add-on** (`reasonance-orchestra`, ex issue #4): that routes tasks
  across models / is a general node orchestrator. The framework is **methodology, not routing**.
- **Not the rest of swissknife.** The plugin's current components are the **lab**: the guardians'
  prototype on Claude Code and Codex, where ideas are tried on real cases. The framework is the
  **product** that inherits only what passed the test.
- **Not a separate "harness" add-on.** The guardians are **part of the framework** (decided
  2026-07-18): the framework's engine runs them (§4; spec Step 4). They may be **extracted** into a
  standalone quality add-on later — usable in plain chat too — if that value emerges; extracting them
  later is easy.
- **It doesn't decide direction.** You approve the plan; you give the design direction; taste stays
  human. The framework enforces decisions, it doesn't make them.

## 6. Non-negotiable principle — model-agnostic

The framework must work **equally excellently whatever model the user picked in the chat** (Claude,
Gemini, Codex, opencode, or an API model). Its power comes from the **process** — structure, fresh
context, deterministic gates, research, tests — **never** from prompting tricks specific to one model.
The evidence (validated independently, 2026-07-17): **deterministic gates give uniform lift across every
model tried; injected persuasive text is tuned to a specific model, doesn't transfer, and is ineffective
or harmful if reused blindly**. Hence the rule: deterministic guardians first; per-model-tuned ones only
with tuning, never fake-active. (See `spec.md` for the mechanics and the supporting research.)
