# CLI field guide

Use the linked swekit command from the repository you intend to inspect. Without a link, substitute node followed by the absolute path to src/cli.ts. The CLI does not execute project-defined setup or test commands.

## Context and permissions

Copy [this example](../examples/profiles.yaml) into a private SWEKIT_HOME/profiles.yaml and replace its keys with actual absolute directory roots. The default home is ~/.swekit. Personal, work, client, open-source, sandbox and restricted bindings are supported. Missing or conflicting bindings are restricted. Keep unrelated environments separate at the account or filesystem level.

Run `swekit profile` and `swekit why`. Environment options live under SWEKIT_HOME/profiles/PROFILE.yaml. Project and directory settings use .ai/options.yaml. A final `swekit config override.yaml` evaluates a temporary file without persisting it. [Allowed options](../schemas/options.json) include testing, review, parallelism, worker and experiment ceilings and Git preferences. Local project options may tighten constraints. The CLI reports settings for host use. It never grants permission or changes Git automatically.

Use `swekit init web-app` on a known personal project. For shared work obtain permission first and append --approved. Review generated metadata, especially visibility. Ignore transient files before recording anything sensitive. A suitable starting point follows.

```gitignore
.ai/evidence/
.ai/handoffs/
.ai/tasks.json*
.ai/experiments/
```

## A task from brief to verification

Run at the Git root. Record evidence locally and keep untracked state ignored. Review what can safely be promoted into a durable backlog.

```sh
swekit task API-1 BACKLOG "Return an empty result for an empty query" standard
swekit task API-2 BACKLOG "Show the empty state" standard API-1
swekit task API-1 READY "Contract approved"
swekit task API-1 ACTIVE "Assigned to the API checkout"
swekit task API-1 VERIFYING "Regression suite passed"
swekit review-budget cross API-1 standard
```

A reservation records a review attempt, never its outcome. Use local, cross or specialist with a consistent branch or change ID. Provide a quoted reason for follow-ups. Caps are two attempts per kind for low and standard, three for high and critical. Preserve the ledger across worktrees.

Copy [the pending example](../examples/delivery.json) to .ai/evidence/API-1.json. Match ID and risk, use actual full revisions and supply pass with a meaningful detail for each required check. Use na with a reason for inapplicable build, lintTypes, docs or behavior. Low permits na for review. Standard and above require independent and a matching reviewed revision. High adds specialist, integration and recovery. Critical adds approval.

`swekit task API-1 COMPLETE "Evidence reviewed"` validates a clean checkout and current HEAD. The CLI checks structure and revision, never the truth of a claim. Use REWORK to reopen. BLOCKED and WAITING require a reason. The authoritative task history lives under SWEKIT_HOME/projects keyed by the shared Git directory. Each checkout mirrors its updated tasks in .ai/tasks.json. Link worktrees within the same environment only. `swekit handoff API-1` creates an ignored local outline to complete before transfer. If a process is interrupted, confirm no writer owns a stale lock before recovering it.

## Knowledge and updates

A notebook is optional. See [private knowledge](knowledge.md) to create one. Run `swekit knowledge init` for guided setup, `swekit knowledge init PATH` to preview or add `--apply` to verify visibility via GitHub CLI and save a new connection. Existing connections are preserved.

### Manual connection

Keep the private notebook outside public trees. For a separate private Git clone, put its absolute directory on line one of SWEKIT_HOME/notebook.txt and its exact HTTPS GitHub origin ending in .git on line two. Do not embed credentials. Both the workspace and notebook must have unambiguous personal bindings. Verify the remote is private. Run `swekit notebook` then `swekit notebook sync` to fast-forward a clean main branch. Publication remains explicit.

`swekit sync codex` previews a newer stable instruction bundle. Add --apply for a managed installation. An opt-in session launcher can invoke `swekit startup codex` before opening a personal project. This fast-forwards a configured private notebook, checks approved stable instructions and managed skills, and continues offline. It does not install a startup hook. The publisher marks an approved stable GitHub release as latest and attaches instructions.json produced by `swekit bundle` in UTF-8. SHA-256 from GitHub detects mismatches. Trust still depends on the publisher and GitHub. Review CLI or skill code updates separately. No downloaded executable is run by sync.

## Bounded measurements

From the framework root run `node src/cli.ts experiment examples/benchmark.mjs 3 10 10 --trusted`. The arguments are the local evaluator, trial count, total seconds and minimum percentage improvement. The synthetic example uses smaller-is-better scores. A trusted evaluator receives 0 for baseline then each trial number. It returns JSON containing label, pass and at least three positive values. Include correctness and resource constraints in pass. Each trial compares medians with the fixed baseline. Results are recorded locally.

The evaluator runs as the current user. Inspect it first and use an isolated environment. Time limits apply to the direct child. Do not launch descendants, use secrets or incur costs. No automatic source rollback occurs.

## Verification

`npm run verify` checks types, tests and adapters. `swekit privacy-check tracked` scans the index. Review the actual diff and history separately. Pattern checks cannot establish absence of confidential information. A factual independent review and live host checks remain separate steps.
