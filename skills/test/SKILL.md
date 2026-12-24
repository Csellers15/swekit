---
name: test
description: Choose and run meaningful checks
---
# Choose and run meaningful checks

Start with the changed behavior and project test commands.

1. Map happy, edge and failure paths to deterministic tests.
2. Use isolated fixtures and exercise real contracts at boundaries.
3. Run affected suites and expand coverage when shared code changes.

For a retryable save, simulate a timeout after the server commits. Repeat the same request and check both the record count and the message shown to the user. Use QA for the full interaction.

## Evidence

Report commands, results, flakes and untested environments.

## Limits

Separate inherited failures and never silence assertions to pass.
