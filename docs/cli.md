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

Preview, check and interactive launch share one plan. Preview reports whether the executable was found and whether managed Codex rules are current. Missing executables or missing, edited or overridden Codex rules block check and launch. A different verified release produces a warning. Preview does not print command paths, environment values or private instructions.

Capability labels describe the adapter. `supported` means SWEKit implements the operation. `limited` indicates a filtered environment. `version-dependent` means the installed Claude CLI must support prompt files. `unsupported` means the adapter cannot provide that feature. Only fully supported capabilities can be required. A version check does not verify authentication or feature support.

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

Unmapped paths, ambiguous roots, other profile labels and conflicting project ownership stop launch. This selection applies only to sessions started through this command. It does not isolate accounts, credentials, filesystem access or host memory. Use separate OS accounts where confidentiality requires isolation. Work notebook sync is manual. Desktop apps do not automatically route sessions.

### Opt in to a validated launcher

Keep the native composition route below if your coordinator already controls Claude. For the supervised route, run `swekit diagnose` or `swekit diagnose --json` from an individual project or dedicated orchestration folder. Both use preview validation without a model turn or state writes. A blocked result exits with status 1. Verified workspace checks say nothing about authentication, account, effective permissions or native plugin discovery.

Add only the needed fields under `launch` in the private profile YAML outside all repositories. The example requires replacement values. Review the installed executable and its supported flags first. Use its SHA-256 from `Get-FileHash` or `shasum -a 256` in lowercase. Reapprove after upgrades. Trust the executable location, runtime and dependencies separately.

```yaml
launch:
  host: inherit
  executableSha256: "<approved executable digest>"
  models: ["approved-model"]
  directories: ["/example/work/other project"]
  required: [ORCH_ID, ORCH_ROLE]
  tools: ["/example/private/bin"]
```

- Omit `launch` to keep standard routing. `inherit` selects the existing native configuration directory outside projects. It rejects detected conflicting provider authentication variables. It does not copy credentials, enable arbitrary environment forwarding or change native policy. Confirm the intended account and billing in the host before use.
- Use `swekit start -- --model approved-model --add-dir "/example/work/other project"`. Use the same suffix on diagnose. Codex also accepts `-m`. Repeated directories must be distinct, disjoint, exact approved absolute paths under the same profile. Use standalone checkouts. No positional prompts, shell wrappers, command forwarding or permission overrides. Treat added folders as possible write grants. They do not guarantee instruction discovery. Inspect their contents and native settings first.
- Only names in `schemas/launch.json` can be requested. Unlisted ORCH variables are removed. Tool directories extend the worker PATH after assistant selection. Opt in separately with `credentials: [ORCH_TOKEN]` for a short-lived worker credential. The launcher supplies the secret at runtime and owns expiry. Version probes omit it. Treat workers, hooks and descendants as trusted recipients.
- For Claude only, approve one external `settings.file` and `settings.sha256` under launch. Use `--settings` after the delimiter with that exact file. Only a JSON object such as `{"permissions":{"deny":["Bash","Write","Edit"]}}` is accepted. SWEKit passes a validated snapshot. No hooks, environment changes, arbitrary JSON or repeated settings. Native policies still apply. Verify actual restrictions independently.
- For isolated Claude only, leave host at default, initialize the isolated host once, pin the executable and set `sessions: true`. Use `swekit start --new-session review`, then `swekit start --resume review` with identical arguments and identity. SWEKit binds its own random provider ID after clean exit. The label is local, distinct from worker IDs. Changes to instructions, policy, directories or required identity block reuse. Native account changes and transcript integrity are outside this check. No pickers, transcript paths, forks, implicit continuation, preexisting sessions or Codex resume.
- Interactive launches inherit the terminal and return the worker exit status. Inspect private session files and locks under SWEKIT_HOME/sessions after a crash. Confirm no worker owns a lock before manually removing it. Never delete unrelated host files. Roll back by reverting the launcher command and removing only the added launch fields.

### Verification matrix

| Scenario | Windows | Linux container | macOS |
| --- | --- | --- | --- |
| Coordinator and worker identity, directories, model and role arguments | Synthetic | Synthetic | Pending |
| Reviewer deny rules and QA denial cases | Synthetic | Synthetic | Pending |
| Coordinator, reporting tool, reviewer arguments and QA failure code | Local mock processes | Local mock processes | Pending |
| Process exit and prompt cleanup | Local process | Local process including signal exit | Pending |
| Live accounts, hooks, settings precedence, worker messaging and completion reporting | Pending | Pending | Pending |
| Input, resize, Ctrl+C, status 130 and prompt cleanup | ConPTY mock worker | tmux 3.3a mock worker | Pending |

Before adoption, have a coordinator launch an identified worker, confirm a message arrives, verify a reviewer cannot write, and have QA report an intentional failure and its exact exit code. Check native policy, hooks, account and terminal behavior in a disposable approved session. Windows termination can be abrupt. No guarantee is made about detached grandchildren. Compare the [Claude CLI reference](https://code.claude.com/docs/en/cli-reference), [settings precedence](https://code.claude.com/docs/en/settings) and [Codex CLI reference](https://developers.openai.com/codex/cli/reference/) against the installed builds.

## Keep an existing launcher

Use `swekit instructions render claude` or `swekit instructions render codex` to print only the public methodology. This is equivalent to `preview`. Keep native skills, hooks, authentication, permissions and session management in the existing launcher. Use `swekit native claude preview` to inspect optional namespaced skills.

### Compose a Claude role

From a single work project, add an approved directory of standalone Markdown files to the private `SWEKIT_HOME/profiles/work.yaml`. The default home is `~/.swekit`. Keep approved directories outside SWEKit home, mapped workspaces and repositories. Treat anyone who can edit these files as a trusted instruction author.

```yaml
instructions:
  roleRoots:
    - /example/private/roles
```

Use an absolute local path. Project options cannot grant this permission. Preview first, then choose a fresh output name for each concurrent session.

```sh
role="/example/private/roles/review.md"
output="${SWEKIT_HOME:-$HOME/.swekit}/sessions/work/review-01.md"
swekit instructions compose claude --role "$role" --output "$output" --dry-run
swekit instructions compose claude --role "$role" --output "$output"
```

Only after a successful write, give that file to the existing launcher's single `--append-system-prompt-file` argument. Do not also inject the originals. Composition includes core rules, work guidance, optional `profiles/work.md` and the optional role in that order. Neither command starts an assistant. Composition reports only source presence, size and write status. It cannot verify native policy, prompt snapshots, account selection or hooks. Use a fresh session for changed instructions.

Each private input must be a regular UTF-8 file up to 32 KiB. The combined SWEKit budget is 64 KiB. Use self-contained prose. Common imports, relative references, duplicate SWEKit headers and identical role and profile inputs are rejected. These checks cannot detect every semantic conflict. Keep the output directory private. Use a new Markdown file directly under `SWEKIT_HOME/sessions/work`. Existing files are never overwritten. The caller owns the result and should remove it on exit or launch failure, and inspect leftovers after a crash. To roll back, revert the launcher argument and remove the role approval.

Unlike `swekit start`, native composition does not launch or constrain child processes. An external launcher must propagate `SWEKIT_SESSION_PROFILE=work` to cooperating SWEKit commands to keep work restrictions across directory changes. This cannot enforce filesystem isolation. Never use a shared account as a substitute for required OS isolation.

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

### Personal folder inside a work directory

Use this exception only when the work root groups independent projects. In the private `profiles.yaml`, name the exact work key that the personal folder may override.

```yaml
"/example/projects": work
"/example/projects/individual":
  profile: personal
  overrideWorkRoot: "/example/projects"
```

Use real absolute paths. Only these two bindings may match the personal subtree. A plain `personal` label still conflicts with `work`. Missing or mismatched parents, linked roots, additional matches, an enclosing Git checkout above the personal folder or nonpersonal project ownership block the exception. Malformed configuration stops resolution. Git environment overrides, linked worktrees and submodules with redirected Git metadata are restricted within a nested personal exception. Use a standalone clone there. With nested overrides configured, work checkouts must keep Git metadata in work roots and avoid Git environment redirects. Launch and composition reject a directory or enclosing repository that spans conflicting mapped roots. Launch from an individual project instead.

Check `swekit profile` and `swekit start --dry-run` inside the child and a work sibling. Expect personal/Codex and work/Claude respectively. To revoke personal access and keep the child restricted, replace its object with the plain `personal` label. Removing the child entry instead makes it inherit work.

The caller and notebook must share an unambiguous personal or work profile. `swekit start` sets `SWEKIT_SESSION_PROFILE` for child processes. A CLI inheriting it returns restricted if the directory changes to another profile. Direct launches and processes that clear the variable lack this extra check. Configure the optional work notebook separately. This exception cannot provide filesystem isolation. Keep private notes outside shared project trees. Older CLIs and hooks that accept only string bindings cannot read the new format.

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

Keep the private notebook outside public trees. For a separate private Git clone, put its absolute directory on line one of SWEKIT_HOME/notebook.txt and its exact HTTPS GitHub origin ending in .git on line two. Do not embed credentials. For work use SWEKIT_HOME/notebook-work.txt instead. Both the workspace and notebook must have matching personal or work bindings. Verify the remote is private. Run `swekit notebook` then `swekit notebook sync` to fast-forward a clean main branch. Publication remains explicit.

`swekit sync codex` previews a newer stable instruction bundle. Add --apply for a managed installation. An opt-in session launcher can invoke `swekit startup codex` before opening a personal project. This fast-forwards a configured private notebook, checks approved stable instructions and managed skills, and continues offline. It does not install a startup hook. The publisher marks an approved stable GitHub release as latest and attaches instructions.json produced by `swekit bundle` in UTF-8. SHA-256 from GitHub detects mismatches. Trust still depends on the publisher and GitHub. Review CLI or skill code updates separately. No downloaded executable is run by sync.

## Bounded measurements

From the framework root run `node src/cli.ts experiment examples/benchmark.mjs 3 10 10 --trusted`. The arguments are the local evaluator, trial count, total seconds and minimum percentage improvement. The synthetic example uses smaller-is-better scores. A trusted evaluator receives 0 for baseline then each trial number. It returns JSON containing label, pass and at least three positive values. Include correctness and resource constraints in pass. Each trial compares medians with the fixed baseline. Results are recorded locally.

The evaluator runs as the current user. Inspect it first and use an isolated environment. Time limits apply to the direct child. Do not launch descendants, use secrets or incur costs. No automatic source rollback occurs.

## Verification

`npm run verify` checks types, tests and adapters. `swekit privacy-check tracked` scans the index. Review the actual diff and history separately. Pattern checks cannot establish absence of confidential information. A factual independent review and live host checks remain separate steps.
