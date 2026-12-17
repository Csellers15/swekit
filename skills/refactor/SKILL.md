---
name: refactor
description: Simplify code without changing behavior
---
# Simplify code without changing behavior

Start with observable invariants and a bounded module.

1. Add characterization tests at public boundaries.
2. Remove one duplication or isolate one responsibility at a time.
3. Compare behavior, complexity and readability with the starting point.

## Evidence

Show unchanged contract checks and explain the simplification.

## Limits

Revert only owned edits if behavior drifts.
