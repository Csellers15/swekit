---
name: database
description: Review a schema or query change
---
# Review a schema or query change

Start with schema, data volume and recovery requirements.

1. Identify readers, writers, invariants, locks and compatibility windows.
2. Test upgrade and recovery on synthetic fixtures including duplicates and nulls.
3. Compare execution plans and verify row counts and constraints.

## Evidence

Report integrity, performance, downtime risk and recovery evidence.

## Limits

Keep live mutations gated and stop on unexpected data.
