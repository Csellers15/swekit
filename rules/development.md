## Development

1. Establish the expected behavior. Read the applicable project guidance, inspect the working tree and trace the affected path before editing. Follow existing conventions.
2. Match planning to the change. For a small fix, state the expected result and proceed. For a feature, identify the user outcome, boundaries and observable checks. Resolve consequential design choices before building.
3. For a bug, reproduce it when possible. Identify the failing boundary and test one explanation at a time. Add a failing regression test when practical, apply the smallest sound fix and rerun it. If the evidence contradicts the diagnosis, investigate again.
4. Build one working slice at a time. Keep unrelated cleanup separate. Use an isolated checkout when sessions could overlap. Never switch another session's branch or modify shared dependencies underneath it.
5. Keep planning, implementation and review in one session by default. When handing work off, include the intended result, decisions and reasons, workspace, current evidence and next unresolved question.
