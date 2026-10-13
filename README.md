# VIBE NEXT

Research delegation for Claude Code and Codex. Whenever a user requests
information research anywhere in a prompt, the main agent delegates collection
to the research role and keeps judgment and the final answer.

| Runtime | Research role | Model policy |
|---|---|---|
| Claude Code | `vibe-next:research` | Latest native Haiku family alias |
| Codex | `vibe_research` | Latest Luna exposed by the native model catalog |

Independent parallel research uses multiple instances of the same role. Every
researcher follows the same model policy and returns sources, relevant passages,
contradictions and coverage gaps. The research feature is an explicit user
requirement; it has no telemetry or comparative benchmark gate.

## Start

Requires Python 3.11+, Node/npm and authentication for the chosen native CLI.
From this checkout:

```bash
python3 tools/vibe.py claude
python3 tools/vibe.py codex
```

The launcher runs the current published CLI using `npx ...@latest`. Model
selection is refreshed at launch, so adopting a new family version does not
require editing a model ID manually. Restart through the launcher when a new
release becomes available during an existing session.

Use another working directory without changing your global model settings:

```bash
python3 tools/vibe.py codex --cwd /path/to/project
python3 tools/vibe.py claude --cwd /path/to/project
```

CLI arguments follow `--`:

```bash
python3 tools/vibe.py codex -- exec "Research the current alternatives, then explain the tradeoffs"
python3 tools/vibe.py claude -- -p "Research the current alternatives, then explain the tradeoffs"
```

## How delegation works

Claude receives a coordinator instruction on real user prompts, covering
research-only requests and research steps inside larger tasks without a keyword
classifier. The model interprets the request; hooks do not themselves spawn an
agent. A scoped tool hook protects `vibe-next:research` from model overrides and
redirects native WebSearch/WebFetch calls outside that role to the researcher.
Other agents keep their intentional model choices. The native Haiku route
requires the direct Anthropic configuration; family/provider overrides are
rejected rather than assumed to mean latest.

Codex preparation queries `model/list` through app-server without starting a
model turn, chooses the highest supported Luna version and writes the native
custom-agent configuration. The role's model takes precedence over an explicit
spawn override. The main conversation receives the coordinator rule through a
managed block in `AGENTS.md`; the research worker performs collection directly.

The launcher configures parent hosted web search as disabled and enables live
web search in the research role. This uses native configuration rather than
adding a blanket model-router hook. It is not a universal network boundary:
shell commands and unrelated MCP tools are outside that hosted-search setting.

Codex preparation maintains only:

- `.codex/agents/vibe_research.toml`, regenerated from the native catalog;
- the project `web_search` default in `.codex/config.toml`;
- the marked research block in `AGENTS.md`.

Other project settings and existing guidance are preserved. An existing
unmanaged agent with the same name is not overwritten. Discovery failure or no
Luna in the catalog stops preparation without selecting the main model instead.

Preparing configuration alone starts no model session:

```bash
python3 tools/vibe.py codex --prepare-only
```

The `--cli /absolute/path` option is for integration checks with an explicit
installed CLI; it bypasses automatic CLI package updating.

## Refoundation status

Version **0.35.1** removes the explanation-format detector, read-honesty blocker,
claim-without-search detector, rhetoric blocker, blanket model-router and
planner enforcement, historical model-guard, research-sweep classifier and
heartbeat dashboard. Their historical evidence remains in Git and the audit
documents. The research instructions are substantially shorter and shared
between the two runtime definitions.

Planner and executor definitions remain available for explicit use. Existing
project acceptance, stale-edit and Git utilities are retained separately pending
their next review; they are not prerequisites for research. Telemetry recorders,
body composers, GitHub issue/comment exports and their recording state have been
removed from the active code. The plugin has five active hook commands. Historical
audits and evidence remain available in the documentation.

## Documentation

- [Refoundation decisions](docs/plans/REFOUNDATION-2026-10-12.md)
- [Research model policy](docs/plans/RESEARCH-MODEL-POLICY-2026-10-12.md)
- [Research evidence contract](docs/plans/RESEARCH-EVIDENCE-CONTRACT.md)
- [GitHub feedback triage](docs/GITHUB-TRIAGE-2026-10-12.md)
- [Historical methodology](docs/METHODOLOGY.md)
- [Historical findings](docs/FINDINGS-v1.md)

## License

All rights reserved. See [LICENSE](LICENSE).
