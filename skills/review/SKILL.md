---
name: review
description: Independently inspect a change
---
# Independently inspect a change

Start with the expected behavior, target and immutable revision.

1. Confirm the change is open and compare against its merge base.
2. Trace each risky path through callers, contracts and tests.
3. Verify suspected defects with reachable inputs, severity, file location and impact.

For a permissions change, trace one allowed user and one denied user from the entry point to storage. Verify denial leaves no partial write. Report the path and reproducible condition for each finding.

## Evidence

Deliver confirmed findings, refutations and uncovered paths tied to the reviewed revision.

## Limits

Keep the checkout unchanged and mark missing independent review explicitly.
