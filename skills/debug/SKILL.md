---
name: debug
description: Isolate a failure
---
# Isolate a failure

Start with reproduction steps, expected behavior and observed error.

1. Reduce to a minimal case and identify the last known good boundary.
2. Trace inputs and outputs across layers with sanitized observations.
3. Test one hypothesis at a time and seek a counterexample.

For an empty search result, compare the request, the raw response and the rendered rows for one fixed query. If the response contains rows, isolate the client mapping before changing the database. Once reproduced, use the fix playbook.

## Evidence

Report the failing boundary, evidence and a regression test design.

## Limits

Keep diagnosis separate from speculative edits.
