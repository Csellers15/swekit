# SWEKit

**Software engineering workflows for AI assistants** · {{version}} · MIT · Node.js 24+ · Git

SWEKit gives a solo developer a consistent way to plan, build, test and resume work across AI assistants. Use the playbooks directly, or add the CLI to manage instructions, track assignments and verify delivery.

**Start here** · [Setup](#setup) · [How work moves](#workflow) · [Configuration](#configuration) · [Skills](#skills) · [All 15 decisions](#decisions) · [Mac check](#mac-check)

This page contains the complete public guide. Expand a reference section to see the exact instructions, templates or commands. [Optional knowledge](#optional-private-knowledge) · [Troubleshooting](#troubleshooting)

Private notes stay in a separate repository.

```mermaid
flowchart LR
	A["Describe a goal"] --> B{"Scope and risk"}
	B -->|Small| C["Direct change"]
	B -->|Routine| D["Plan a working slice"]
	B -->|Complex| E["Coordinate workers"]
	C --> F["Check the result"]
	D --> F
	E --> F
	F --> G{"Evidence sufficient?"}
	G -->|Yes| H["Deliver"]
	G -->|No| I["Fix or report a gap"]
	I --> F
```

## Setup

Windows and Linux passed local verification. macOS remains experimental. Cloning the project leaves your host settings unchanged.

{{include manual/quickstart.md}}

## Workflow

**Example** · A search page shows a blank screen when a filter matches nothing. Reproduce the empty response, confirm whether the API or UI owns the behavior, then check that clearing the filter restores the results. A new database or a redesign would need a separate decision.

### Who does what

```mermaid
flowchart TD
	A["Developer sets the goal"] --> B{"Consequential decision?"}
	B -->|Yes| C["Compare options and get approval"]
	B -->|No| D["Plan scope and acceptance checks"]
	C --> D
	D --> E{"Independent slices?"}
	E -->|No| F["One implementation session"]
	E -->|Yes| G["Agree on shared contracts"]
	G --> H["Worker A · isolated checkout"]
	G --> I["Worker B · isolated checkout"]
	H --> J["Integrate and verify"]
	I --> J
	F --> J
	J --> K["Coordinator validates delivery"]
```

{{include workflows/develop.md}}

{{include agents/roles.md}}

### Task states

A message records what happened. A state describes what can happen next. A worker can submit a delivery while its task is still in verification.

```mermaid
stateDiagram-v2
	[*] --> BACKLOG
	BACKLOG --> READY
	READY --> ACTIVE
	READY --> BLOCKED
	ACTIVE --> WAITING
	WAITING --> ACTIVE
	WAITING --> BLOCKED
	ACTIVE --> BLOCKED
	BLOCKED --> READY
	ACTIVE --> VERIFYING
	VERIFYING --> BLOCKED
	VERIFYING --> REWORK
	REWORK --> BLOCKED
	REWORK --> ACTIVE
	VERIFYING --> COMPLETE
	COMPLETE --> REWORK: New evidence
```

Any unfinished task may also move to CANCELLED. Cancellation is final. A blocked task needs a reason and a next action.

### Everyday work and optional coordination

For a small fix, state the expected result, reproduce it, change the smallest relevant part and rerun the affected checks. Report the result and any unresolved risks. A separate planning document or worker assignment is unnecessary for a single edit. The risk of the change determines the checks.

For larger work, agree on the interfaces, dependencies and acceptance criteria for each slice. Use the least costly capable tools. Escalate when evidence shows the need. Avoid duplicate reviews. Preserve the reviewed revision and require a material change before repeating a review. Never present a merged change as open.

For an optimization experiment, agree on a meaningful threshold and a time or attempt limit. Keep inputs and environment stable. Record the hypothesis, observation and decision for each trial. Keep only reproducible gains that justify their complexity and preserve the safeguards.

For a routine report, give the outcome and verification in a sentence or two. Keep detailed evidence locally when needed. For a handoff, add the objective, revision, decisions and reasons, remaining risks and next action. Make failed or skipped checks, blockers and required approvals visible even in a brief reply.


### Report examples

| Situation | Example response |
| --- | --- |
| Small fix | Fixed the empty query. All 12 search tests passed. |
| Build failed | The build failed on a missing type. Browser checks were skipped. |
| Approval needed | The migration rewrites stored data. Approval is required before applying it. |
| Architecture | Keep one repository while the tools share a release cycle. Revisit if permissions diverge. |
| More detail requested | The parser accepted blank input. I added a failing test, normalized whitespace and reran all 12 cases. No storage code changed. |

### Review and risk

{{include rules/quality.md}}

```mermaid
flowchart TD
	A["Run relevant checks"] --> B{"Risk"}
	B -->|Low| C["Inspect the change"]
	B -->|Standard| D["Independent review"]
	B -->|High| E["Specialist review and integration tests"]
	B -->|Critical| F["Confirm approval and test recovery"]
	F --> E
	C --> G{"Finding?"}
	D --> G
	E --> G
	G -->|None| H["Verify delivery against the final revision"]
	G -->|Reported| I{"Confirm in code"}
	I -->|Refuted| J["Explain the evidence"]
	I -->|Outside scope| K["Record in backlog"]
	I -->|In scope| L["Fix and rerun affected checks"]
	J --> H
	K --> H
	L --> A
```

### Escalation

Escalate the unresolved question while keeping completed work and evidence. A risk of data loss, a security concern or an exhausted budget stops execution immediately.

```mermaid
flowchart LR
	A["Observe failure"] --> B{"Transient?"}
	B -->|Yes| C["Bounded retry"]
	B -->|No| D["Test a different explanation"]
	C --> E{"Resolved?"}
	D --> E
	E -->|Yes| F["Verify and resume"]
	E -->|No| G{"Three distinct attempts?"}
	G -->|No| H["Reassess assumptions"]
	H --> D
	G -->|Yes| I["Escalate this problem with evidence"]
```

## Configuration

### What follows you across machines

The public release contains generic rules and skills. A machine needs a local installation and its own profile bindings. Signing in alone does not enroll a new computer.

```mermaid
flowchart TD
	A["Approved public release"] --> B["Check version and digest"]
	B --> C["Update managed rules and skills"]
	C --> D["Windows"]
	C --> E["Linux"]
	C -.-> F["macOS · verification pending"]
	G["Private notebook"] --> H{"Personal workspace and clean notebook?"}
	H -->|Yes| I["Fast-forward private clone"]
	H -->|No| J["Leave private notes untouched"]
	K["Local credentials and profile paths"] --> H
```

### Which settings apply

```mermaid
flowchart TD
	A["Host permissions and required policies"] --> B["Framework defaults"]
	B --> C{"Trusted local directory binding"}
	C -->|Personal| D["Personal profile"]
	C -->|Work or client| E["Authorized environment only"]
	C -->|Unknown or conflicting| F["Restricted defaults"]
	D --> G["Project settings"]
	E --> G
	F --> G
	G --> H["Directory settings"]
	H --> I["Temporary task options"]
	I --> J["Effective settings with source information"]
```

A lower layer can tighten a limit. It cannot grant permission to publish, spend money or transfer information. Check the active profile before opening any private material.

{{include docs/knowledge.md}}

{{include docs/cli.md}}

{{include docs/troubleshooting.md}}

{{include docs/automation.md}}

## Experiments and learning

{{include workflows/autonomy.md}}

### Should a change survive the experiment?

An optimization that makes a request faster by returning stale data fails the correctness check. Keep the measurement and the reason for rejection.

```mermaid
flowchart TD
	A["Measure baseline and set limits"] --> B["State one hypothesis"]
	B --> C["Run an isolated trial"]
	C --> D{"Safeguards pass?"}
	D -->|No| E["Discard the trial"]
	D -->|Yes| F{"Meaningful improvement?"}
	F -->|Yes| G["Keep best verified result"]
	F -->|No| E
	E --> H["Record result and reasoning"]
	G --> H
	H --> I{"Useful trials and budget remain?"}
	I -->|Yes| B
	I -->|No| J["Summarize evidence and tradeoffs"]
```

### Where a correction belongs

```mermaid
flowchart LR
	A["Correction or lesson"] --> B{"Scope"}
	B -->|Current task| C["Apply once"]
	B -->|Project| D["Record a project decision"]
	B -->|Personal| E["Propose a private preference"]
	B -->|Reusable| F["Remove identifying details"]
	F --> G["Propose a framework change"]
	E --> H{"Approved?"}
	G --> H
	H -->|Yes| I["Persist in the approved location"]
	H -->|No| J["Keep the existing policy"]
```

## Skills

Use `swekit skills --grouped` for 16 starting points. For a broken feature start with debug and use fix after reproduction. For a new feature start with plan and use spec for unresolved requirements. For interaction tests start with test and use QA for the user journey. All 29 existing names remain available through `swekit skills` and native discovery.


Use ordinary language or read an individual playbook with `swekit skill NAME`. Expand a name to see its inputs, steps, evidence and limits. Hosts use the `swekit-` prefix for installed skills.

{{skills}}

## Decisions

{{include docs/design.md}}

{{include docs/traceability.md}}

## Reference

{{templates}}

{{adapters}}

{{examples}}

## Verification and releases

{{include docs/verification.md}}

## Mac check

{{include docs/mac-check.md}}

{{include docs/operations.md}}

{{include docs/release-checklist.md}}

{{include CHANGELOG.md}}

{{project}}

{{include CONTRIBUTING.md}}

### Maintaining this guide

Edit the source sections and run `npm run guide`. Run `npm run guide:check` to detect stale content. Use hard tabs for code indentation. YAML and the npm-generated lockfile retain their required or generated formatting. The guide generator reads a fixed selection of public files. It never reads private notebook entries, raw evidence or session handoffs.
