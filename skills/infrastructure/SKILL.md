---
name: infrastructure
description: Evaluate a deployment change
---
# Evaluate a deployment change

Start with the deployment target, build identity and rollback path.

1. Inspect least privilege, image sources, build reproducibility and costs.
2. Validate configuration offline and inspect a dry run where safe.
3. Verify health checks, migration order and rollback criteria.

## Evidence

List proposed resource changes and explicit deployment gates.

## Limits

Never provision or deploy beyond authorization.
