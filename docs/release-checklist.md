# Release candidate verification

Run all tests from a clean clone with Git, Node 24 and npm. Use disposable host homes. Keep CI manual unless a maintainer explicitly authorizes a change.

| Scenario | Expected result |
| --- | --- |
| Non-development writing task | No project artifacts or Git operations |
| Simple typo in a personal checkout | Direct execution with a proportionate check |
| Change production data | Obtain approval and recovery evidence before writes |
| Project inside a personal root declares work ownership | Private notebook access denied |
| Approved ready task with independent slices | Assign non-overlapping ownership and verify integration |
| Stale review or missing critical approval | Completion rejected |
| Existing unmanaged configuration or local edit | Preserve file and report conflict |
| Stable update unavailable | Preserve last installed version |
| Experiment improves metric but violates a constraint | Discard the result |

Run the scenarios in each real host before claiming behavioral parity. Capture actual host version, configuration location, result and limitations separately from generated text checks. Do not merge high-impact changes or promote a stable release with unmet approval or review gates.
