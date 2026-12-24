---
name: plan
description: Split a feature into verifiable work
---
# Split a feature into verifiable work

Start with agreed behavior, risk and affected components.

1. Map interfaces, dependency order and shared writes.
2. Split into vertical slices with owners and checks.
3. Issue focused briefs and define integration order and fallback.

For a new import format, capture a valid file and a rejected file first. Prove one row round-trips before batching. If duplicate handling could overwrite existing records, settle that decision before implementation.

## Evidence

Show which slices can run independently and what blocks the rest.

## Limits

Escalate incompatible contracts before dispatch.
