# macOS release check

Use a fresh checkout and Node.js 24 or newer with npm and Git. Start in a directory you use for personal projects.

```sh
git clone --branch v1.0.0 --depth 1 https://github.com/Csellers15/swekit.git SWEKit-mac-check
cd SWEKit-mac-check
node verify.mjs
```

The verifier installs locked packages in this checkout with lifecycle scripts disabled, then tests configuration, upgrades, rollback, removal, workspace ownership and private notebook isolation with synthetic data. If the Codex CLI is available it also checks all 29 skills in a disposable project. It does not call a model or activate global instructions.

Share the short swekit-report file from the checkout. It contains the platform, runtime versions and pass, fail or skipped statuses. No personal paths or raw logs go into the report. A failure in the test suite needs the failing test name as well. Keep command output with private paths local. No Actions runner or background service is needed.

This check works independently of existing AI configuration.
