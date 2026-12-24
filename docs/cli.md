# CLI field guide

Use the linked swekit command from the repository you intend to inspect. Without a link, substitute node followed by the absolute path to src/cli.ts. The CLI does not execute project-defined setup or test commands.

## Workspace profiles

Run `swekit start` in a mapped project to open the selected assistant. Launching a desktop app directly leaves its usual startup behavior unchanged. This opt-in command is available from the updated source CLI. If `swekit help` lacks `start`, install dependencies in the updated checkout with `npm ci --ignore-scripts` and use the absolute CLI path from your project.

```sh
swekit start --dry-run
swekit start --check
swekit start
```

The preview resolves the current directory without launching anything or printing private rules. Check invokes only the selected executable with `--version` and verifies managed Codex instructions on the personal route. Start opens the interactive assistant in the current directory. Use a trusted absolute PATH entry with a native executable. Windows needs an exe, not a shell shim.

Example private bindings in `~/.swekit/profiles.yaml` follow. Substitute real absolute paths and preserve any existing bindings. Leave out Work on a personal-only machine.

```yaml
"/Volumes/Dev/Personal": personal
"/Volumes/Dev/Clients": personal
"/Volumes/Dev/Work": work
```

| Binding | Assistant | Rules | Notebook |
| --- | --- | --- | --- |
| personal | Codex | Existing managed SWEKit AGENTS.md plus project rules | Existing personal configuration |
| work | Claude Code | Shared SWEKit Claude rules plus optional private work.md | SWEKit skips personal notebook access from work |

For personal projects use `setup codex` from the updated CLI if a managed install is missing. Review its preview first. The launcher refuses unmanaged, edited or overridden instructions. A verified managed version different from the checkout produces a warning. Normal host hooks still run. The launcher does not install skills, change settings or enroll a notebook.

For work, use a company-approved installation of Claude Code supporting `--append-system-prompt-file`. Keep additional approved instructions in `~/.swekit/profiles/work.md` outside source control. The Claude session receives combined rules through a temporary file in `SWEKIT_HOME/sessions`. Normal exit and launch failures remove it. After a forced shutdown inspect that folder privately for leftover files. The launcher sets CLAUDE_CONFIG_DIR to SWEKIT_HOME/hosts/claude-work and passes only a limited environment. Sign in with an approved work account and confirm that required company settings still apply. The usual user-level Claude configuration and shell credentials may be unavailable. Executables must be installed outside mapped workspace roots. Check for conflicting rules before use.

Unmapped paths, ambiguous roots, other profile labels and conflicting project ownership stop launch. This selection applies only to sessions started through this command. It does not isolate accounts, credentials, filesystem access or host memory. Use separate OS accounts where confidentiality requires isolation. No work knowledge sync or automatic routing for desktop apps is included.

## Context and permissions

Copy [this example](../examples/profiles.yaml) into a private SWEKIT_HOME/profiles.yaml and replace its keys with actual absolute directory roots. The default home is ~/.swekit. Personal, work, client, open-source, sandbox and restricted bindings are supported. Missing or conflicting bindings are restricted. Keep unrelated environments separate at the account or filesystem level.

Run `swekit profile` and `swekit why`. Environment options live under SWEKIT_HOME/profiles/PROFILE.yaml. Project and directory settings use .ai/options.yaml. A final `swekit config override.yaml` evaluates a temporary file without persisting it. [Allowed options](../schemas/options.json) include testing, review, parallelism, worker and experiment ceilings and Git preferences. Local project options may tighten constraints. The CLI reports settings for host use. It never grants permission or changes Git automatically. The Git preferences and testing style are advisory. Automatic push defaults to false. Even a trusted preference cannot authorize committing, pushing or merging. A host must independently confirm authority. Worker limits, experiment budgets and delivery review checks are enforced by the corresponding commands. A project or task may tighten them.

Use `swekit init web-app` on a known personal project. For shared work obtain permission first and append --approved. Review generated metadata, especially visibility. Ignore transient files before recording anything sensitive. A suitable starting point follows.

```gitignore
.ai/evidence/
.ai/handoffs/
.ai/tasks.json*
.ai/experiments/
```

### Communication preferences

SWEKit defaults to short, outcome-first replies. In the active profile file under `SWEKIT_HOME/profiles/` (for example, `personal.yaml` or `work.yaml`), set only the fields you want to change. These are the defaults.

```yaml
communication:
  verbosity: concise
  progress: milestones
  explanations: on-request
  challengeDecisions: true
```

| Setting | Choices |
| --- | --- |
| `verbosity` | `concise` summarizes the result. `detailed` includes more evidence and context. |
| `progress` | `milestones` reports meaningful steps. `blockers` limits updates to blockers and decisions. `frequent` adds intermediate results. |
| `explanations` | `on-request` offers deeper reasoning when asked. `proactive` explains key tradeoffs up front. |
| `challengeDecisions` | `true` invites evidence-based pushback. `false` skips optional debate. Mistakes and material risks still surface. |

Run `swekit communication` inside a project to see the guidance the assistant should follow. Use `swekit why` for the source of each field. Project and directory options cannot override these preferences. Shared instructions contain only the fallback and lookup command. Use an updated CLI and refreshed host instructions together. Hosts without CLI access use the fallback.

For one task, ask “Give me the detailed version for this task.” Or supply a temporary YAML file with `communication.verbosity` set to `detailed` and ask the assistant to use `swekit communication task.yaml` for that task. Only supplied fields override profile preferences. The command prints guidance without saving it or changing a running assistant. Host requirements still apply.

**Short example** — Fixed the empty search results by trimming whitespace. All 12 unit tests passed. Browser checks were skipped because the test server was offline.

**Detailed example** — Trailing spaces made the search miss exact matches. The fix trims the query before comparison and preserves spaces between words. All 12 unit tests passed, including the new trailing-space case. The test server was offline, so the browser interaction is still unverified.

Both styles preserve failed or skipped checks, material risks and required approvals. Testing, review, permissions and safety rules stay in force. Write documentation at the depth its audience needs.

## Routine delivery

For an ordinary change, work directly, verify the result and report it. No tracker is required. If you use the optional ledger, the normal path is BACKLOG → READY → ACTIVE → VERIFYING → COMPLETE. Keep recovery states for exceptions. A missing required reviewer leaves work in VERIFYING. The threshold depends on risk even for a small patch.

Use `"format": "routine"` in a low or standard DELIVERY record to group the evidence. Include outcome and scope under criteria, applicable checks and results under tests, and risks, omissions and exceptions under risks. Standard changes and any project with `review: always` also require review and independent entries plus the exact reviewed revision. Use full evidence for additional checks, high risk or critical work. Existing full records and task history remain readable. Placeholder text alone cannot complete new work.

```json
{
	"event": "DELIVERY",
	"format": "routine",
	"id": "DOC-1",
	"risk": "low",
	"revision": "<full HEAD>",
	"checks": {
		"criteria": { "status": "pass", "detail": "Corrected the setup command in the guide" },
		"tests": { "status": "pass", "detail": "Ran the documented command in an empty home" },
		"risks": { "status": "pass", "detail": "Only documentation changed" }
	}
}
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

Copy [the pending example](../examples/delivery.json) to .ai/evidence/API-1.json. Match ID and risk, use actual full revisions and supply pass with a meaningful detail for each required check. Use na with a reason for inapplicable build, lintTypes, docs or behavior. Low permits na for review only when `review: always` is absent. Standard and above require independent and a matching reviewed revision. High adds specialist, integration and recovery. Critical adds approval.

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
