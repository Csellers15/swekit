# SWEKit 1.0.0 verification

| Area | Coverage | Limits |
| --- | --- | --- |
| Operating systems | Local Windows and isolated Linux on Node 24 | [macOS](mac-check.md) remains experimental |
| Codex CLI | Temporary project discovery and native user discovery | Host approval controls session hooks |
| Claude Code | Initialization command inventory in an isolated home | No authenticated model turn |
| Gemini CLI | Enabled skill list in an isolated home | No authenticated model turn |
| Generic Markdown | Preview, install, remove and local edit detection | Behavior depends on the consuming host |
| Updates | Digest checks, version comparisons, same-version repair, offline use, rejected edits and rollback | Instructions and enrolled native skills only |
| Development | Workspace ownership, dependency evidence, review budgets and bounded QA | Model delegation and independent review require an available host |
| Notebook | Personal binding, immutable note reads and clean fast-forward checks | Privacy depends on local accounts and the remote repository |

## Local checks

Use Node 24 or newer. Run npm ci --ignore-scripts in a fresh clone, then node verify.mjs. The report omits raw output. The optional Codex discovery test requires the CLI on PATH. With trusted Claude Code and Gemini CLI installations use the following additional check.

```sh
node tests/host-discovery.ts /absolute/path/to/claude /absolute/path/to/gemini-cli/bundle/gemini.js
```

For private sync, configure a personal profile and notebook as described in [the CLI guide](cli.md). Run the startup command from the intended project root. A configured notebook never automatically pushes. A missing or ambiguous binding skips private sync.

## Optional Codex startup hook

The entry point src/session.ts accepts Codex SessionStart JSON on standard input. Register a command invoking a trusted absolute Node executable and an absolute path to this file under a pinned installation. Scope the matcher to startup and resume. Review the exact command in [Codex hooks](https://learn.chatgpt.com/docs/hooks) before trusting it. The hook skips nonpersonal workspaces and never includes note text in the model context. Restart the session after a successful update. Remove its entry to disable automatic checks. Keep other hooks intact.

For a manual rollback first disable startup sync, then use rollback codex --apply and native codex rollback --apply for components that changed. Review the previous configuration before use. A stable update uses the GitHub release asset digest. It assumes a trusted publisher and does not replace local CLI code.

The CLI writes exclusive lock files for managed operations. After an interruption, verify that no process owns a lock before removing it. Reconcile local edits with snapshots when an update cannot be completed. Review and reconcile any branch changes before retrying notebook sync.
