# Operating model

Read the [CLI guide](cli.md) for supported commands. This design separates guidance from enforcement. A host supplies model choice, delegated workers, browser access, permissions, scheduling, CI and communications. CLI records describe evidence supplied by the operator. They cannot prove that an independent review actually happened.

## Installation boundaries

Use a dedicated configuration home or account where shared global guidance is inappropriate. Per-project exports are the conservative option for mixed-use machines. Never place private notes inside a public project. Global instructions are limited to generic content. Review any generated text before installing. Existing user files and unknown local changes must survive.

## Stable promotion

Verify install, upgrade, rollback and removal on Windows and Linux. macOS remains experimental until its local verification report is available. Confirm adapter prompts with the actual hosts. Inspect publication candidates and dependency audit. Review changes in behavior and record any migrations. Publish an approved stable version only after gates pass. A release candidate is for evaluation. Keep the previous installation available offline.

## Knowledge hygiene

A personal notebook is a separate private Git clone. Sync only in a confirmed personal workspace, only from its configured trusted origin and only by fast-forward. Never push implicitly. For other environments use independently approved stores. No credentials in configuration.
