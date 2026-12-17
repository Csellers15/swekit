# Troubleshooting

| Symptom | Check | Recovery |
| --- | --- | --- |
| Shell cannot find `swekit` | Run `node src/cli.ts help` in the source clone | Run `npm link --ignore-scripts` there or invoke the CLI by absolute path |
| Unknown `knowledge` command | Check `swekit help` for `knowledge init` | Use the updated source CLI. Instruction sync does not replace CLI code |
| Host ignores instructions | Run `swekit doctor codex` | Verify the target directory and start a fresh session. Preserve unmanaged files |
| Profile is restricted | Run `swekit profile` in both directories | Check absolute roots, conflicting bindings and project ownership. Keep work projects separate |
| Privacy check fails | Run `gh auth status` and review repository access on GitHub | Confirm the repository is private, use its exact HTTPS clone URL ending in `.git` and try again |
| Sync stops | Inspect `git status` in the notebook | Preserve local changes, resolve divergent history manually and retry from clean `main` |
| Lookup returns nothing | Check the committed revision with `swekit notebook` | Use a tracked Markdown file under `lessons` and search for a word of two or more characters |

Keep notebook paths, excerpts and authentication output out of public issue reports.
