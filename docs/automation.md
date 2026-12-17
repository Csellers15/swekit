# Local automation

The commands below use a linked CLI. From the SWEKit checkout substitute `node src/cli.ts` for `swekit`. Commands that inspect Git run from the target project root.

## Install a skill set separately

Choose a scope first. On a mixed-use machine install under a personal project. Preview the destination and skill names before applying.

```sh
swekit native codex preview --dir .agents/skills
swekit native codex install --dir .agents/skills --apply
swekit native codex remove --dir .agents/skills --apply
```

Omit --dir for user-wide installation only on an appropriate account. The managed directories are [Codex](https://developers.openai.com/codex/skills/) .agents/skills, [Claude Code](https://code.claude.com/docs/en/skills) .claude/skills, [Gemini CLI](https://geminicli.com/docs/cli/skills/) .gemini/skills and generic .swekit/skills. A host may share discovery paths with another host. Use --dir for custom locations.

Each skill is prefixed with swekit-. Existing directories, edited files and linked destinations block replacement. The rollback action swaps back to the last managed set. Snapshots live under SWEKIT_HOME. Project installs create project files. Review their Git visibility before committing. Use `node tests/codex-smoke.ts` to check discovery with a locally installed Codex CLI in a disposable repository.

## Coordinate people or host workers

1. Confirm ownership, active worktrees, expected base and dependencies. Keep each writer in a separate clean checkout. Draft a brief outside the working tree following [the example](../examples/brief.yaml).
2. Run `swekit dispatch claim ../brief.yaml` in the assigned checkout. Share the returned brief only with an authorized worker. The reservation covers the branch, workspace and declared paths. All cooperating worktrees need the same SWEKIT_HOME.
3. Use `swekit dispatch list` for reservations. A second claimant for the same scope must wait. The ledger is cooperative. It cannot prevent an unrelated program from editing the checkout.
4. Verify the resulting diff and behavior. Record delivery separately. Run `swekit dispatch release UI-1 ui-worker` in the original workspace once ownership can safely end. Release never deletes branches or marks work complete.

The host supplies model sessions and messaging. These commands coordinate ownership without creating billable model calls. For separate clones or machines, coordinate scope outside this machine-local ledger.

## Run automated checks

Read [the example plan](../examples/checks.yaml) and its [runner](../examples/check.mjs). Previewing validates dependencies, resolves independent batches and produces a review token.

```sh
swekit coordinate examples/checks.yaml
```

Inspect the scripts and imported code before execution. Pass the printed reviewToken as the second argument to coordinate to run the plan. The token binds the parsed plan, revision, root, options and entry scripts. It detects changes and conveys no additional privileges. Jobs execute local Node scripts as the current user with inherited environment. Use a separate test environment and synthetic data. Do not run an untrusted plan, launch background processes or put secrets in arguments.

Independent jobs with different scopes run together up to the configured worker limit. Each scope runs once per batch. A failure blocks dependent jobs. Checkout drift stops further batches. The command returns a nonzero status for incomplete checks. Private evidence stores revision, schedule, durations and output digests under SWEKIT_HOME/runs. Review result details using the underlying project checks. A passing automated job cannot substitute for independent code review.

## Personal reference lookup

After configuring the private notebook as described in [the CLI guide](cli.md), use `swekit lookup regression testing`. This returns up to ten matching excerpts from small tracked Markdown files. The profile, origin and clean main branch are checked first. Keep the output private. The pattern filter is only a precaution.

## Session startup

After first activation, call `swekit startup codex` in an approved personal workspace before launching a fresh session. A launcher example for PowerShell follows.

```powershell
function Start-SWEKitCodex {
    swekit startup codex
    if ($LASTEXITCODE -eq 0) { codex }
}
```

The launcher is opt-in and does not change your shell profile. Only approved stable instruction bundles update automatically through this path. Native skills, private notebook and CLI changes still have separate update steps.
