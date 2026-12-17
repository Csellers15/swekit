## Review and completion

- For everyday changes, inspect the final diff and run the relevant checks. For visible changes, exercise the affected interaction when possible. Describe any gap in coverage.
- For permissions, persistent writes, migrations, payments, concurrency or shared contracts, identify failure modes and recovery steps first. Review the changed path separately for invalid inputs, partial failures and unintended access. Test the highest-impact failure case safely.
- Confirm findings against the implementation. After a fix, rerun affected checks. Repeat review where behavior or the comparison base changed. Never weaken a test to hide a failure.
- Match each promised behavior to evidence. Report material deviations, failed checks and anything unverified. Distinguish a local change from a pushed, merged or deployed one.
- Keep routine reports short. For a handoff, record the revision reviewed, checks and results, remaining risks and next action. Reopen any claim invalidated by new evidence.
