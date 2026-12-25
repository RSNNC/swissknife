# Swissknife

See the [latest release](https://github.com/RSNNC/swissknife/releases/latest) and
[release/update instructions](docs/RELEASING.md). CI validates each push on `main`
and publishes an immutable version tag and GitHub Release after the checks pass.

## Project direction

Swissknife is the first add-on of [Reasonance](https://github.com/RSNNC/reasonance) and stays installable on
its own as a plugin for the CLIs (Claude Code, Codex and others). Until 0.53.x it was called vibe-next.

To install the Git marketplace and enable updates for your host:

```bash
python3 tools/update.py codex --enable-auto --prepare /path/to/project
python3 tools/update.py claude --enable-auto
```

Run the command for the host you use, then start a new session. Claude uses its
native auto-update setting. Codex upgrades Git marketplaces by itself at every
session start and ties hook approval to the plugin's contents, so after each
release it asks once to approve the changed hooks: open `/hooks` and press `t`,
or run `python3 tools/update.py codex`. Every hook is named `Swissknife: …`
(`Swissknife (launcher): …` for the hooks the launcher writes in a project).
These commands update the plugin installation, not the working Git repository.

Research delegation for Claude Code and Codex. Whenever a user requests
information research anywhere in a prompt, the main agent delegates collection
to the research role and keeps judgment and the final answer. When the user asks for
clarification, a local hook loads teaching guidance for the previous reply.
The model handles wording beyond the local signals through a semantic fallback.

| Runtime | Research role | Model policy |
|---|---|---|
| Claude Code | `swissknife:research` | Latest native Haiku family alias |
| Codex | `swissknife_research` | Latest Luna exposed by the native model catalog |

Independent parallel research uses multiple instances of the same role. Every
researcher follows the same model policy and extracts data from every unique URL
returned by its searches, recording supporting passages, contradictions and
coverage gaps. The research feature is an explicit user
requirement; it has no telemetry or comparative benchmark gate.

Design-system work has its own activity profiles: collection remains Luna/Haiku,
visual visits and analysis use Terra/Sonnet, the idea with its rendered directions,
the look of the full page in the chosen direction and their judgment against the
references use Astra/Opus, synthesis, completion and implementation use Sol/Sonnet,
and a justified unresolved problem may use Astra/Opus. The profiles,
native roles and browser protocol are described in
[Design execution](docs/DESIGN-SYSTEM-ESECUZIONE.md). Site visits start with
Chrome MCP or an equivalent interactive browser; textual fetches are not visual evidence.

## Start

Requires Python 3.11+, Node/npm and authentication for the chosen native CLI.
From this checkout:

```bash
python3 tools/swissknife.py claude
python3 tools/swissknife.py codex
```

The launcher runs the current published CLI using `npx ...@latest`. Model
selection for every Codex role is refreshed at launch, on the newest visible model
of its family. The plugin does the same when `codex` is started directly.
Restart through the launcher when a new
release becomes available during an existing session.

Use another working directory without changing your global model settings:

```bash
python3 tools/swissknife.py codex --cwd /path/to/project
python3 tools/swissknife.py claude --cwd /path/to/project
```

CLI arguments follow `--`:

```bash
python3 tools/swissknife.py codex -- exec "Research the current alternatives, then explain the tradeoffs"
python3 tools/swissknife.py claude -- -p "Research the current alternatives, then explain the tradeoffs"
```

## How delegation works

Both runtimes use the same local Italian/English prompt matcher in
`plugin/scripts/prompt_signals.py`. A `UserPromptSubmit` command checks each real
user prompt without calling a model. Recognized research requests receive an
explicit delegation instruction, including research embedded in a larger task.
Broad/worldwide or parallel scope adds at least three distinct research briefs
unless the user specifies another count, with different queries, geographic
coverage and independent sources. The main model assigns briefs to the research
role and combines the returned evidence.

Ordinary prompts, recognized negations, quoted examples, code blocks and internal
notifications produce no extra prompt context. Common phrase recognition and
instruction delivery are deterministic; arbitrary language understanding, query
planning and actual agent spawning remain model work. A short coordinator rule
covers requests beyond the matcher rather than treating a finite phrase list as
complete understanding.

Claude loads that short fallback at SessionStart. Its scoped tool hook protects
`swissknife:research` from model overrides and redirects native WebSearch/WebFetch
outside that role to the researcher. The owned design roles use their
table's family in its newest version (`opus[1m]`, `sonnet[1m]` in their definition); foreign agents keep their model choices. The native route requires direct Anthropic configuration;
family/provider overrides are rejected rather than assumed to mean latest.

The same plugin hook commands support both hosts. They detect Codex through
`PLUGIN_ROOT`, which takes precedence over the `CLAUDE_PLUGIN_ROOT` compatibility
alias that Codex also supplies. Claude Code supplies `CLAUDE_PLUGIN_ROOT`.
Outside a plugin hook, `CODEX_THREAD_ID` identifies a Codex invocation; otherwise
an explicit `--runtime claude` or `--runtime codex` is required. The launcher's
explicit choice always takes precedence. Unknown hosts produce an error instead
of receiving the wrong model policy. Stop checks share the same output format.
When running as a Codex plugin, design guidance points to the bundled skill;
without the plugin, the launcher path uses the prepared project skill.

Codex preparation queries `model/list` through app-server without starting a
model turn, chooses the newest visible model of each role's family (Luna, Terra, Sol, Astra) and writes the native
custom-agent configurations, including available design roles. The coordinator
uses the configured role without model overrides. The main conversation receives its rule through a
managed block in `AGENTS.md`; the research worker performs collection directly.
When the plugin is installed in Codex (its hooks appear in `hooks/list` for the project, even
if one is disabled), its own hooks and skills serve the project: the launcher writes no hooks or
skills there and removes the copies it made earlier, keeping foreign hooks and unmarked skills.
Approving the plugin's hooks stays with `/hooks` or `tools/update.py codex`; the launcher only
reports hooks still waiting. Without the plugin,
the launcher installs prompt routing and project acceptance in `.codex/hooks.json`. It resolves
the hooks’ native hashes and trusts only those generated definitions for the current
invocation, preserving existing foreign hook-state settings. It stops if the
required routing hook is missing or disabled, and does not use a blanket trust bypass.

The launcher configures parent hosted web search as disabled and enables live
web search in the research role. This uses native configuration rather than
adding a blanket model-router hook. It is not a universal network boundary:
shell commands and unrelated MCP tools are outside that hosted-search setting.

Codex preparation maintains only:

- `.codex/agents/swissknife_research.toml`, regenerated from the native catalog;
- `.codex/agents/swissknife_design_{visual,direction,judge,build,review}.toml`, on the newest available model of each family;
- `.codex/swissknife-design-routing.json`, a preparation report, not a runtime or usage log;
- the project `web_search` default in `.codex/config.toml`;
- the marked coordinator block in `AGENTS.md`;
- without the plugin, generated prompt and Stop handlers in `.codex/hooks.json`, preserving foreign hooks;
- without the plugin, `.agents/skills/swissknife-explain/SKILL.md`, copied from the shared skill source;
- without the plugin, `.agents/skills/design-system-generator/` and `.agents/skills/writer/`, refreshed only when marked as managed.

Other project settings and existing guidance are preserved. An existing
unmanaged agent with the same name is not overwritten. Discovery failure or no
Luna in the catalog stops preparation without selecting the main model instead.
An unavailable design model is reported and its managed role is not installed;
other roles remain usable. Existing foreign role definitions are not shadowed.

The launcher is optional. With the plugin installed and its hooks approved, starting
`codex` directly is enough: the SessionStart hook (`plugin/scripts/codex_roles.py`) writes the
same roles in `~/.codex/agents/` (or `CODEX_HOME/agents`), choosing the models from the catalog
Codex caches at startup. Codex lists roles before hooks run but reads each file at every spawn,
so a new model applies to the current session, while the roles installed by the very first
session work from the next one; the hook says so. It also refreshes the copies the launcher left in
the project, and leaves alone files without the Swissknife marker and roles declared in
`config.toml`. Removing the plugin leaves those marked files: delete `~/.codex/agents/swissknife_*.toml`.
The project `web_search` default and the `AGENTS.md` block remain launcher work. Changes to an installed plugin require updating that
installation and starting a new session; editing this checkout does not update
the installed cache or remove instructions already loaded into a conversation.

Preparing configuration alone starts no model session:

```bash
python3 tools/swissknife.py codex --prepare-only
```

The `--cli /absolute/path` option is for integration checks with an explicit
installed CLI; it bypasses automatic CLI package updating.

## Extraction from every research URL

Each researcher opens every unique URL returned by its searches and extracts
the data relevant to its assigned question. The returned inventory accounts for
every result: original URL, redirect destination if any, access outcome,
extracted facts and supporting passages, dates/versions and missing data.
Pages without relevant data are recorded after inspection. Blocked or partial
pages remain explicit gaps; snippets are not represented as page extraction.

The coordinator combines a concise synthesis with the complete inventories.
Duplicate URLs can reuse an extraction within the same task; distinct URLs and
contradictory evidence stay visible. This covers URLs returned by the queries
and additional sources opened for the brief, without recursively crawling every
link on the web. Extraction is research-worker model work, not a deterministic
hook guarantee. Full HTML and intermediate tool logs need not enter the main
conversation, but the data inventory must not be silently truncated.

## Optional project acceptance

Declare the project's check command in `.swissknife/check.cmd`, for example:

```bash
npm run build
npm test
```

The Stop hook runs the complete file with Bash, stopping on failed commands or
pipelines. It runs at every main-conversation completion in an opted-in project,
regardless of editing tool or transcript shape. Without a declaration it is
silent. `.claude/done-gate.cmd` remains a compatibility fallback, using its first
non-comment command; the new file takes precedence.

Passed checks produce a visible result without continuing the conversation.
A failed or incomplete check requests one correction attempt. If the next Stop
still fails, the hook ends the continuation with an explicit unresolved result;
it neither loops indefinitely nor treats that result as a pass. Empty config,
missing commands and timeouts are reported. The check timeout is 120 seconds;
timed-out process groups are terminated. `SWISSKNIFE_DONE_GATE_DISABLE=1` disables it;
the launcher also respects native disabling of the optional Codex Stop handler.

The hook uses no transcript scanning, persistent sentinel, telemetry or model
call. Only the checks declared by the project establish acceptance; a passing
build does not establish untested user flows or visual behavior.
Native contracts: [Codex Stop hooks](https://learn.chatgpt.com/docs/hooks),
[Claude Code Stop hooks](https://code.claude.com/docs/en/hooks).

## Permission prompts in bypass mode

In `bypassPermissions` mode Claude Code still asks before some actions, such as
the dangerous `rm` check on paths built from variables. You chose not to be
asked, and a prompt raised by a subagent reaches only your terminal: the
coordinating agent receives no event and the worker waits indefinitely.

The `PermissionRequest` hook reviews each of these prompts on your behalf. A
Sonnet reviewer, without tools and without your plugins, receives the request,
the task (a worker's brief, or your latest requests to the main agent) and the
latest steps. It allows the action when it serves the task, stays within the
task's scope, and the flagged risk cannot cause damage outside that scope.
Otherwise it denies with the reason and a safer way to reach the goal; a
denied worker is told to report the action to the coordinator. If the review
cannot be completed, the prompt is denied: nothing waits on a prompt nobody
answers. The review takes a few seconds and only runs on these prompts.

In the other permission modes every prompt stays with you, and Codex is
untouched. The hook keeps no state and records nothing; an allowed action is
not announced (Claude Code shows no hook message for this event).

Claude Code documents that any `PermissionRequest` hook keeps the dangerous
`rm` prompt on even when `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS`
is set, so with this plugin that variable no longer waives it: the reviewer
decides instead. The native `permissions.denyInsteadOfPrompting` setting
(Claude Code 2.1.319) only denies, in every mode, so it is not used here.

## Optional Git status

Git checks are outside session startup. Inspect the local state explicitly:

```bash
python3 tools/git-status.py
python3 tools/git-status.py --cwd /path/to/project --fetch
```

Only `--fetch` refreshes origin refs. The utility reports branch, working-tree
state and ahead/behind against the configured upstream. It does not pull or
inject a question menu into the conversation.

## Session continuity

The plugin does not currently maintain an automatically updated project-status
file. Older planning documents refer to manually written handoff notes and
external memory files; they are not an installed autosave feature.

An additional automatic project handoff or autosave system is excluded from this
version by user decision (2026-10-13): no demonstrated remaining problem justifies
its context and maintenance cost. Write a short manual handoff only when a
specific task needs one; there is no extra automatic writer or periodic update.

Native session transcripts, context compaction and optional memories serve
different purposes: resuming a chat, shortening its active context, and recalling
selected prior information. They do not guarantee an up-to-date shared project
status. Codex documents [saved-session commands](https://learn.chatgpt.com/docs/learn/best-practices)
and [local memories](https://learn.chatgpt.com/docs/customization/memories);
local memories are off by default and can be generated asynchronously when enabled.

## Explanations on request

`swissknife-explain` applies to real clarification requests in Italian and English.
Representative examples:

| Intent | Italian | English |
|---|---|---|
| Express confusion | "non ho capito", "non mi è chiaro", "non ci arrivo" | "I don't understand", "I don't get it", "I'm lost" |
| Ask for another explanation | "spiegami", "spiegami meglio", "me lo rispieghi?" | "explain this", "clarify", "explain that again" |
| Ask for simpler language | "in parole semplici", "spiegamelo più semplicemente" | "plain English", "explain in simpler terms" |
| Learn a definition or process | "cosa significa", "spiegamelo passo passo" | "what does this mean", "break it down", "walk me through it" |

The hook recognizes these common signals and injects the teaching guide directly;
skill selection is not required on that path. Merely quoting the phrases or
recognized negations do not activate it. The matcher is conservative and finite:
it cannot resolve every ambiguous sentence. Other formulations are handled by
the short fallback rule and the native `swissknife-explain` skill.

For a clarification such as "non ho capito", the instruction targets the most
recent assistant reply unless the user explicitly names another subject. The
main model explains meanings, unfamiliar product/business/technical terms,
prerequisites and acronyms, then ties them to a concrete example. It should build
understanding and teach vocabulary, using a different example or simpler
foundation when a follow-up still expresses confusion.

The hook reads the shared body in `plugin/skills/swissknife-explain/SKILL.md` only when
needed. The body is never put into SessionStart or a permanent `AGENTS.md` block.
The native skill remains available as a semantic fallback and for manual use;
Codex has it from the plugin, or, without the plugin, from a generated copy in
`.agents/skills/swissknife-explain/SKILL.md`.
No explanation agent, response-format detector, automatic approval pause or
telemetry is added. Loaded context can remain in conversation history.

Codex hook discovery, context injection and trust follow the
[official hook contract](https://learn.chatgpt.com/docs/hooks). Launch through
`tools/swissknife.py` to get invocation-scoped trust. If you use the prepared project
with Codex directly, review/trust the hook through `/hooks` as required by Codex.

## Refoundation status

Version **0.35.1** removes the explanation-format detector, read-honesty blocker,
claim-without-search detector, rhetoric blocker, blanket model-router and
planner enforcement, historical model-guard, research-sweep classifier and
heartbeat dashboard. Their historical evidence remains in Git and the audit
documents. The research instructions are substantially shorter and shared
between the two runtime definitions.

Version **0.38.0** archives planner/executor, stale-edit and the old auto-pull
detector outside plugin discovery. Project acceptance is rewritten for both
runtimes; Git status is an explicit utility. Research requires extraction from
every returned result URL. Telemetry recorders,
body composers, GitHub issue/comment exports and their recording state have been
removed from the active code. Hybrid prompt routing remains in place: four Claude
hook commands and two Codex handlers. Historical audits and archived components
remain available in the documentation.

Version **0.39.0** adds the `design-system-generator` skill: the method for creating and
maintaining a complete design system in any project, with its test tools and a yearly
history of Webby winner trends. It is routed like research: the local matcher
recognizes interface and design requests and tells the model to load the skill; a
SessionStart rule covers other wording. Codex projects receive a managed copy from
the launcher.

Version **0.40.0** rebuilds that history for the 2024, 2025 and 2026 editions with one
method: winners measured and photographed from the web archive on the day the winners
were announced, every archived copy reviewed, photo sheets judged with written criteria
by readers given mixed years, and calibrations (archive against live, reader against
reader) that set the margins the map uses before calling anything a change.

## Documentation

- [Current decisions and install/update commands](docs/UPDATE-0.38.0.md)
- [The design system skill (0.39.0)](docs/UPDATE-0.39.0.md)
- [The trend history for 2024–2026 (0.40.0)](docs/UPDATE-0.40.0.md)
- [Photo sheets checked against hand visits (0.40.1)](docs/UPDATE-0.40.1.md)
- [Giant text measured instead of judged from photos (0.40.2)](docs/UPDATE-0.40.2.md)
- [Skill references published, tests shown in the catalog (0.40.4)](docs/UPDATE-0.40.4.md)
- [The repertoire of approved mechanisms, the gesture visit and the motion measurement (0.41.0)](docs/UPDATE-0.41.0.md)
- [Refoundation decisions](docs/plans/REFOUNDATION-2026-10-12.md)
- [Research model policy](docs/plans/RESEARCH-MODEL-POLICY-2026-10-12.md)
- [Research evidence contract](docs/plans/RESEARCH-EVIDENCE-CONTRACT.md)
- [GitHub feedback triage](docs/GITHUB-TRIAGE-2026-10-12.md)
- [Historical methodology](docs/METHODOLOGY.md)
- [Historical findings](docs/FINDINGS-v1.md)

## License

© Davide Briani. Released under the SANSEVIERIA Fair License 1.0 (source-available): see [LICENSE](LICENSE) and [NOTICE](NOTICE).
