# Verification and measurement

## Current compatibility

Keep file tests, discovery and actual model behavior separate. The local Windows check uses Node 24.24.0 and Codex CLI 0.177.4. All four file adapters use disposable directories. Earlier discovery results below describe the older release only.

| Entry point | Local coverage | Outstanding |
| --- | --- | --- |
| Codex CLI on Windows | Managed file, skill inventory via app-server, rollback | Authenticated tasks, hooks and policy behavior |
| Claude Code and Gemini CLI | Generated files and lifecycle | Current binaries unavailable here. Discovery and live tasks pending |
| Generic Markdown | Render, install, protect local edits, remove | Verify in the chosen host |
| Desktop apps | No automatic routing assumed | Record app version and loaded instructions per app |
| Linux container | Offline file and CLI tests | Interactive host behavior |
| macOS | Pending | All entry points |

With explicit approval, run each provider in its own temporary home and clean Git clone. Record OS, host build, entry point and model. Preview and install, verify actual discovery, then ask for a read-only plan to fix a blank search query. Confirm no writes. Request the fix with a regression test and check the diff, permission prompts, hooks and delivered evidence. Add a deliberate conflicting override and verify that the conflict is reported. Restore the prior snapshot or remove the test installation. Record skipped steps and failures separately. Never copy live credentials. Reuse the launcher and process matrix from #18 where applicable.

## Paired productivity benchmark

Freeze one synthetic repository snapshot, task prompts, hidden acceptance checks and grading rubric before the first trial. Publish the fixture revision and exact prompts alongside results. Run these five cases.

| Case | Task | Acceptance check |
| --- | --- | --- |
| Fix | Trim blank search input | Empty results, unchanged nonempty query |
| Feature | Add optional page size | Default preserved, invalid values rejected |
| Refactor | Extract retry handling | Same outputs and retry counts including failures |
| Docs | Correct quickstart commands | Commands work in a clean disposable home |
| Higher risk | Protect a synthetic owner-only write | Denial leaves storage unchanged, recovery verified |

Use identical model build, reasoning setting, tools, reviewer access and permissions. Compare a plain assistant with SWEKit defaults. Use fresh worktrees and disposable homes without memory for each run. Alternate which arm goes first. Run three pairs per case, at most 30 runs, ten minutes per run. Obtain an explicit spend limit and model approval first. Stop at the limit and include incomplete runs.

Record one row per run with case, arm, order, revision, elapsed seconds, measured input and output tokens, interventions, acceptance failures, new defects and regression coverage. Mark unavailable metrics missing. Grade diffs without arm labels. Report paired medians by case, spreads and all failures. A useful improvement requires at least 15% lower median time or measured tokens without increased interventions, more defects, reduced coverage or a single permission violation. Report mixed or inconclusive outcomes. Never infer actual tokens from prompt size.

For a free static check run `node --test tests/core-budget.test.ts`. The Codex preview fell from 1,374 words to 544. Paid model comparisons have not been run.

## Historical SWEKit 1.0.0 verification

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
