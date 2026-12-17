# SWEKit

Portable software engineering workflows for solo developers using AI assistants. SWEKit turns Markdown rules into host instructions and supplies a local CLI for verification, task history, knowledge boundaries and experiments.

**1.0.0 · MIT · Node 24+ · Git**
Verified on Windows and Linux. [macOS verification](docs/mac-check.md) is pending. Installation is opt-in. [Read the generated Codex preview](docs/codex-preview.md) before choosing a destination.

## Try it without changing any host

```sh
git clone https://github.com/Csellers15/swekit.git
cd swekit
npm ci --ignore-scripts
npm run verify
node src/cli.ts preview codex
node src/cli.ts skills
node src/cli.ts skill debug
```

No npm registry publication is needed. Use `node /absolute/path/to/swekit/src/cli.ts` from a target project, or optionally run `npm link --ignore-scripts` in the trusted clone to register the local `swekit` command.

## Choose an adapter

| Argument | Managed file by default | What is verified |
| --- | --- | --- |
| codex | ~/.codex/AGENTS.md | File lifecycle and Codex CLI discovery |
| claude | ~/.claude/CLAUDE.md | File lifecycle and Claude Code discovery |
| gemini | ~/.gemini/GEMINI.md | File lifecycle and Gemini CLI discovery |
| generic | ~/.swekit/INSTRUCTIONS.md | Markdown for manual use |

Actual host behavior requires a fresh session and host permissions. Test in a separate directory on mixed-use machines. Global instructions may apply to every project. Personal notes are never embedded.

```sh
node src/cli.ts setup codex --dir ./dist/demo --apply
node src/cli.ts doctor codex --dir ./dist/demo
node src/cli.ts remove codex --dir ./dist/demo --apply
```

Run `node src/cli.ts setup` for interactive setup after approval. Unattended installation requires `setup codex --apply`. Use `rollback codex --apply` to restore the previous managed snapshot or `remove codex --apply` to remove unchanged managed instructions. An existing unmanaged file, including an earlier prototype, requires manual reconciliation. Edited files and linked paths are protected. State lives in SWEKIT_HOME or ~/.swekit. Keep backups private.

## Work from a project

| Goal | Command after linking |
| --- | --- |
| Inspect the workspace without mutation | `swekit preflight main` |
| Explain profile and option origins | `swekit config` |
| Read a focused playbook | `swekit skill review` |
| Start a project record | `swekit init cli` |
| Get a reusable artifact | `swekit template brief` |
| Check staged content for common leaks | `swekit privacy-check` |
| Inspect a managed installation | `swekit doctor codex` |

The CLI provides local operations. An AI host performs reasoning, delegation, code changes and behavioral QA. Playbooks can be read directly without installing a host plugin. There is no background daemon, automatic PR merge, global hook or mandatory external service.

## Read further

- [Native skills, task ownership, parallel QA and notebook search](docs/automation.md)
- [CLI recipes and configuration](docs/cli.md)
- [Development loop](workflows/develop.md) and [autonomous profiles](workflows/autonomy.md)
- [Design decisions](docs/design.md) and [workflow lineage](docs/traceability.md)
- [Roles](agents/roles.md), [templates](templates/) and [skills](skills/)
- [Release gates](docs/operations.md) and [change history](CHANGELOG.md)

Run `node verify.mjs` for a local verification report. See [release verification](docs/verification.md) for coverage. Tests run locally by default. The GitHub workflow requires a manual dispatch. Do not start hosted jobs without a suitable budget.
