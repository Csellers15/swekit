## Verification policy

| Risk | Minimum evidence |
| --- | --- |
| Low, cosmetic or documentation | Relevant deterministic checks |
| Standard, routine feature or fix | Checks and independent review |
| High, permissions, payments, data integrity, concurrency or contracts | Checks, independent specialist review, integration tests, failure and recovery analysis |
| Critical, irreversible or production impact | Explicit approval, tested recovery strategy and comprehensive high-risk verification |

Review relevant dimensions of correctness, security, architecture, performance, resilience, test quality, accessibility, dependencies and licensing, conventions, regressions and complexity. Verify findings with reachable examples. Resolve in-scope defects, retest and record unrelated findings separately. Never trade required checks for cost. Never describe self-review as independent.

Start with one review per kind. Justify a follow-up with a material logic or target change. Budget extra high-risk rounds explicitly. Do not review a merged change as open. Record the revision actually reviewed. If unavailable, report the gap and leave the item in verification.

Apply all relevant delivery checks. Acceptance criteria met, implementation complete, tests passed, build successful, lint and types clean, required reviews complete, confirmed defects resolved, behavior verified, documentation current, unintended changes excluded, deviations recorded, backlog updated and remaining risks disclosed. Record why a check does not apply.
