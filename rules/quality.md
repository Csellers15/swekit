## Verification policy

- Low risk requires relevant deterministic checks.
- Standard changes require checks and independent review.
- High risk includes permissions, data integrity, migrations, persistent writes, payments, concurrency and contracts. Require independent specialist review, integration tests and recovery analysis. Test high-impact failures safely.
- Critical changes (irreversible or production impact) require explicit approval, tested recovery and all high-risk checks.

Never count self-review as independent. Record reviewed revisions. If required review is unavailable, leave work in verification. Justify repeat reviews with material changes. Budget extra rounds. Never weaken checks.
