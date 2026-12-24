# SWEKit

**Software engineering workflows for AI assistants** · MIT · Node.js 24+ · Git

SWEKit helps you carry the same development habits between Codex, Claude Code, Gemini CLI and other assistants. Start with a bug report, choose a playbook and leave a record of what passed and what still needs attention.

[Get started](docs/getting-started.md) · [Browse 29 skills](docs/skills.md) · [Read the full guide](docs/full-guide.md)

## Try it in a clone

```sh
git clone https://github.com/Csellers15/swekit.git
cd swekit
npm ci --ignore-scripts
node src/cli.ts preview codex
node src/cli.ts skill debug
```

The preview prints the instructions Codex would receive. The last command shows how to investigate a bug. Neither changes your assistant settings. Try `claude`, `gemini` or `generic` in place of `codex`.

For a local installation in the default Codex directory, review the preview first, then run the interactive installer.

```sh
node src/cli.ts setup codex
node src/cli.ts doctor codex
```

Open a fresh session after installation. On a shared computer, review [workspace profiles](docs/configuration.md) and test in a separate directory first. Global instructions can affect work projects too.

Windows and Linux have been tested. [macOS verification](docs/mac-check.md) is still pending.

## How a change moves through SWEKit

```mermaid
flowchart LR
	A[Describe the goal] --> B{Scope and risk}
	B -->|Small| C[Make the change]
	B -->|Complex| D[Plan a working slice]
	D --> C
	C --> E[Run checks and review]
	E --> F{Enough evidence?}
	F -->|No| G[Fix or record the gap]
	G -->|Fixed| E
	F -->|Yes| H[Deliver and record results]
```

For example, if a search filter drops results, use `debug` to reproduce the missing result, `fix` to add a regression test and repair it, then `review` to check adjacent filters. The assistant runs the work. SWEKit supplies the playbooks and local checks.

| I want to… | Start here |
| --- | --- |
| Pick an adapter, install it or undo an installation | [Getting started](docs/getting-started.md) |
| Understand task states, review expectations and handoffs | [Workflows](docs/workflows.md) |
| Find a playbook by development stage | [Skill library](docs/skills.md) |
| Separate personal, work and client settings | [Configuration](docs/configuration.md) |
| See commands and examples | [CLI guide](docs/cli.md) |
| Set up native skills and task coordination | [Automation](docs/automation.md) |
| Fix setup or sync issues | [Troubleshooting](docs/troubleshooting.md) |

## Do I need a knowledge repository?

**No.** All 29 skills, shared rules and development workflows come with SWEKit. You don’t need access to anyone else’s notes.

A private notebook lets you keep personal lessons, decisions and preferences across computers. Each developer controls their own repository.

```mermaid
flowchart TD
	A[Public SWEKit] --> B[Your PC]
	A --> C[Your Mac]
	A --> D[Another developer]
	A --> E[Developer without a notebook]
	N[Your private notebook] -->|Pull| B
	N -->|Pull| C
	O[Their private notebook] -->|Pull| D
```

Notebook sync pulls committed changes. You choose what to commit and push. Personal lookups require a personal workspace and a personal notebook. An approved work profile can connect its own independent notebook. Work sessions never fall back to personal notes.

[Set up your own notebook](docs/knowledge.md) with `swekit knowledge init` or skip this step entirely.

## Behind the project

[Architecture](docs/architecture.md) · [Design decisions](docs/design.md) · [Verification](docs/verification.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
