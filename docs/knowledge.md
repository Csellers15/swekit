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

## Disconnect or recover

If setup reports an existing connection, inspect `notebook.txt` privately under SWEKit home. To disconnect, close active sync sessions and move that file to a private backup outside SWEKit home. The clone and its history stay intact. To restore the previous connection, put the backup back when no other connection exists. The [CLI guide](cli.md) covers manual configuration without GitHub CLI.
