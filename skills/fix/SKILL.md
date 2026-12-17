---
name: fix
description: Repair a confirmed defect
---
# Repair a confirmed defect

Start with a minimal reproduction and root cause.

1. Add a regression check that fails for the reported reason.
2. Fix the responsible path and rerun the check.
3. Exercise neighboring cases and inspect unrelated diffs.

## Evidence

Show before and after evidence on the same fixture.

## Limits

Reopen diagnosis if the reproduction still fails.
