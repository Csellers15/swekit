# codex-config

Portable working agreements for solo software development. The rules are a draft. Cloning this repository changes no settings.

## Edit the draft

| File | Purpose |
| --- | --- |
| [Working agreements](rules/general.md) | How to collaborate across projects |
| [Development](rules/development.md) | How much planning and testing a change needs |
| [Review](rules/review.md) | When to take a second look and what counts as done |
| [Experiments](rules/experiments.md) | How to compare measurable alternatives |

Keep personal information, credentials, company material and project-specific decisions out of this public repository. Put project conventions in that project's own AGENTS.md.

## Use on another machine

With Git and Node.js 18 or newer, run these commands in a terminal on Windows, macOS or Linux.

```sh
git clone https://github.com/Csellers15/codex-config.git
cd codex-config
node setup.mjs
```

The default command prints a preview. Read it first. To activate these rules for your local user, run `node setup.mjs --install`, then start a new Codex session. Ask it to summarize the active guidance in a project.

The installer combines the four files into AGENTS.md under CODEX_HOME (default ~/.codex). It refuses to replace an existing unmanaged file or local edits. If you already have instructions, reconcile them manually and keep a private backup. An existing AGENTS.override.md can take precedence.

## Update or remove

After publishing changes, run `git pull --ff-only` on each other machine, review the changes and preview again. Run `node setup.mjs --install` to refresh the installed copy. Sync is manual. To remove this installation, run `node setup.mjs --remove`. This only removes an unchanged managed file.

Run `node --test` to check the installer in temporary directories.

## Design references

- [Superpowers](https://github.com/obra/superpowers) influenced the debugging sequence.
- [Agent Skills](https://github.com/addyosmani/agent-skills) inspired explicit quality checks.
- [Autoresearch](https://github.com/karpathy/autoresearch) inspired time-limited experiments.
- [CrewAI](https://github.com/crewaiinc/crewai) informed the separation of planning, implementation and review. One session can do all three.

These are references only. No external agent framework is required.
