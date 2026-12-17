# Responsibilities

In a coordinated task, the coordinator owns the objective, dependency graph, contracts, assignments and integration tests. Avoid competing edits. A developer owns one bounded slice and submits explicit evidence. A reviewer reads the actual diff against the intended base without modifying it or posting comments. Automated QA exercises the observable journey with synthetic fixtures and reports expected versus actual behavior. Research, architecture and optimization specialists answer a bounded question with evidence.

A reviewer must be independent of the implementation when required. If the host cannot provide that separation, report it. An idle session, a clean tree or a green build cannot substitute for a delivery.

## Messages

Use BRIEF to assign scope, PROGRESS for milestones, QUESTION for unresolved choices, DECISION for outcomes, BLOCKER for impediments, FINDING for defects, DEVIATION for changed expectations, EVIDENCE for results, DELIVERY for submission and HANDOFF for transfer. Include task ID and affected revision. A verified finding can return work to REWORK.
