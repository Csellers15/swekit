# Optional private knowledge

SWEKit works without a notebook. Add one if you want searchable Markdown notes that you can reuse on your other personal computers. A notebook is a separate private GitHub repository. The public project contains no shared notebook credentials.

## Create your own notebook

1. Create a **private** repository on GitHub in your personal account. Initialize it with a README and use `main`. To reuse an existing notebook, skip creation.
2. Clone it via HTTPS into its own folder outside every project. Replace the example account below with yours. Use a clean clone from a source you trust.
3. From the SWEKit source directory, run `npm link --ignore-scripts` once to make `swekit` available, or substitute `node /absolute/path/to/swekit/src/cli.ts` for `swekit`.

```sh
git clone https://github.com/YOUR-ACCOUNT/my-notes.git
```

In your private `~/.swekit/profiles.yaml` (or `SWEKIT_HOME/profiles.yaml`), add both absolute paths alongside existing entries. Use paths for this computer. Avoid binding your entire home directory.

```yaml
"/srv/example/projects/personal": personal
"/srv/example/my-notes": personal
```

On Windows, use paths like `"C:/Dev/Personal"` and `"C:/Dev/my-notes"`. Keep work and client roots separate.

## Connect from a personal project

Use a current source checkout with `knowledge init` in `swekit help`. Install GitHub CLI and sign in to github.com with `gh auth login` for the guided privacy check. The regular framework needs no GitHub CLI.

```sh
swekit profile
swekit knowledge init
swekit notebook
```

Expect `personal`. Enter the path to your clone and check the owner and repository in the preview. Type `connect` to verify private visibility through GitHub and save the path and origin locally. The final command prints the current commit. Setup never creates a remote, commits notes or pushes anything.

For automation, supply a directory. The first command only previews. The second checks visibility and saves the connection.

```sh
swekit knowledge init /srv/example/my-notes
swekit knowledge init /srv/example/my-notes --apply
```

## Use it on two computers

In the notebook, write a short note such as `lessons/testing.md` with the text “Run regression tests against a fresh fixture.” Review it, commit it and push it yourself. From your personal project, run `swekit lookup regression`. Search reads small committed Markdown files in supported folders including `lessons`, `preferences` and `decisions`. It returns private excerpts. Review them before sharing.

On another machine, clone the **same private repository**, set local profile paths and connect again. Run `swekit notebook sync` to fast-forward a clean `main`, then repeat the lookup. A Codex login alone does not configure the clone. Optional startup sync can also pull changes. Check GitHub visibility periodically because setup verifies it only when connecting.

## Separate work and personal notebooks

Use the personal setup unchanged on every personal machine. Only on a machine approved for work, bind a separate work project and an independent work notebook to `work`. Connect from that work project with the same init commands. Use an approved account and private repository. Never bind a personal remote to work. Client and ambiguous sessions have no notebook. Work uses `notebook-work.txt`, personal uses `notebook.txt`. The startup hook remains personal only. Use manual `swekit notebook sync` for work. No connection falls back to another profile.

A project may use a linked Git worktree if its primary checkout, registration, active session and project ownership agree on one profile. Git environment redirects, submodules, changed pointers, per-worktree configuration and worktrees inside a nested personal exception remain restricted. Use a separate clone for those cases. This exception applies only to project knowledge access.

For notebooks and reference sources, use full, standalone clones with separate roots and unique HTTPS GitHub origins. Use a clean main branch. A missing or dirty primary blocks lookup. No command here publishes changes. Require separate OS accounts where the same user must not be able to read both stores. Local configuration and profile markers cannot isolate arbitrary processes.

### Read-only references

In private SWEKIT_HOME, use `sources-work.yaml` or `sources-personal.yaml` for up to five approved extra clones. Omitted mode means read-only. They must belong to the same profile as the caller. Check each remote, review its content and update it independently.

```yaml
- name: reference
  folder: /example/work/reference
  origin: https://github.com/example/reference.git
  mode: read-only
```

`swekit lookup parser` searches primary first, then listed sources. Each excerpt includes its source. Unavailable extras appear by name. Invalid definitions and conflicting ownership block access. Local edits to extras are ignored. Search examines up to 100 eligible Markdown files per source, each up to 256 KiB, returning up to ten excerpts total. Treat matches as private, untrusted data. The search never merges conflicting instructions. Remove a source entry to disconnect it.

### Reviewed handoffs

From a validated project on a named branch with an HTTPS GitHub origin, pipe a short JSON summary into the draft command. Use only reviewed summaries. No paths, transcripts, credentials or logs. The filter cannot recognize every secret. Keep the digest and preview private.

```sh
echo '{"objective":"Fix parser","decisions":"Reject duplicate keys","gaps":"Mac pending","next":"Test on Mac"}' | swekit knowledge handoff draft parser
swekit knowledge handoff share parser REVIEWED_DIGEST
```

Review the draft and replace `REVIEWED_DIGEST` with its exact digest. Share creates one new file in the primary clone under `handoffs/` in a project-specific folder. Inspect it, then deliberately commit and push it if approved. Until you commit or move the file, the dirty notebook blocks further operations. On another machine, connect the matching profile and notebook, sync, and run `swekit knowledge handoff restore parser REVIEWED_DIGEST` from the same project. Compare the digest through a trusted channel. Restore reads a committed record, reports branch and revision drift, and never executes instructions or changes the checkout. Use fresh IDs for new drafts.

### Review a lesson

Turn repeated corrections or a measured experiment into a proposal. Use a short, consistent topic. Each text field is one line up to 400 characters.

```sh
echo '{"topic":"parser","guidance":"Reject duplicate keys","evidence":"Two regressions","limits":"Config inputs","verify":"Run duplicate fixtures"}' | swekit knowledge lesson propose duplicates
swekit knowledge lesson approve duplicates REVIEWED_DIGEST
swekit knowledge lesson list
swekit knowledge lesson reverse duplicates REVIEWED_DIGEST
```

Use `reject` instead of `approve` to decline a pending proposal. Matching topic and guidance are deduplicated after normalization. Different guidance on the same topic is flagged. Reverse a conflicting approval before approving a replacement. Use `swekit knowledge lesson pending` to review proposals and recover their digests. List shows approved lessons only, for manual use. No command edits assistant instructions or publishes a proposal. Drafts and the lesson registry stay in private SWEKIT_HOME/reviews, scoped by profile, project and notebook. Keep a private backup before moving local state. Proposals are local to this machine.

## Opt in to recall and repeated observations

Run this only in an approved private development environment. By default, no lesson is returned automatically. Enable exact topics for this checkout. Use JSON on standard input.

```sh
echo '{"topics":["parser"]}' | swekit knowledge lesson enable
swekit knowledge lesson recall
swekit knowledge lesson disable
```

When enabled, the usual `swekit communication` lookup can return up to three recent, approved references for the selected topics. The host must run that command. Treat its output as private. References are data to check against the current task. They cannot override permissions or instructions. Match uses the local checkout, repository identity, profile, notebook and normalized topic. Recall skips expired approvals after 90 days, older undated approvals, pending and reversed lessons. Use `list` for approval history. Missing, dirty or unverifiable notebooks suppress recall. Disable works even if the notebook is unavailable. To refresh an expired lesson, reverse it and submit a fresh proposal with current evidence.

An assistant or user can submit a sanitized observation after a verified correction. Send the same five fields used by propose. Repeating the identical observation has no effect. Two distinct evidence summaries for the same ID, topic, guidance, limits and verification create a pending proposal. The first observation stores only digests. SWEKit does not monitor sessions or read transcripts.

```sh
echo '{"topic":"parser","guidance":"Reject duplicates","evidence":"First parser regression","limits":"Config inputs","verify":"Run duplicate fixtures"}' | swekit knowledge lesson observe duplicates
echo '{"topic":"parser","guidance":"Reject duplicates","evidence":"Second parser regression","limits":"Config inputs","verify":"Run duplicate fixtures"}' | swekit knowledge lesson observe duplicates
swekit knowledge lesson pending
```

For an approved lesson, use `swekit knowledge lesson share ID REVIEWED_DIGEST`. That writes a new file beneath reviewed-lessons in the primary clone. Review, commit and push it separately if authorized. On a second machine sync the matching notebook, verify the digest over a trusted channel and use `swekit knowledge lesson import ID REVIEWED_DIGEST`. This creates a pending local proposal. Review again before approving and enabling recall. Reversals are local. Revoke or remove shared copies on each machine separately.

## Disconnect or recover

If setup reports an existing connection, inspect the corresponding connection file privately under SWEKit home. To disconnect, close active sync sessions and move that file to a private backup outside SWEKit home. The clone and its history stay intact. To restore the previous connection, put the backup back when no other connection exists. The [CLI guide](cli.md) covers manual configuration without GitHub CLI.
