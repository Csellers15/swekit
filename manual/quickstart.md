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

## First task

Try `node src/cli.ts preview codex`, then `node src/cli.ts setup codex` and `node src/cli.ts doctor codex`. Open a fresh CLI session and ask it to reproduce a blank search result and verify one fix. Remove a first installation with `node src/cli.ts remove codex --apply`. After a managed update use `rollback codex --apply` instead. If the destination already contains unmanaged instructions, stop and reconcile them manually.

Use `swekit help all` for advanced commands after linking. Desktop entry points have their own discovery rules. Only `swekit start` explicitly routes a terminal session. You can use a playbook without installing a launcher, notebook or task tracker.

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

The CLI provides local operations. An AI host performs reasoning, delegation, code changes and behavioral QA. Playbooks can be read directly without installing a host plugin. No daemon or automatic merge runs in the background. A session hook is optional.
