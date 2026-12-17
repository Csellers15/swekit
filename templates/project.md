# Project context

Record audience, ownership, visibility, maturity and minimum useful outcome. Identify entry points, external contracts, architecture, approved commands and baseline failures. State which data is permitted in test fixtures. Include one reproducible smoke check and a recovery path.

| Type | First working slice | Early verification |
| --- | --- | --- |
| Web app | One accessible task | Keyboard, viewport and empty state |
| REST API | One resource operation | Schema, invalid input and authorization |
| Full stack | One persisted user action | Contract, migration and end-to-end test |
| Desktop | Open and save a local artifact | Permission errors and restart |
| Mobile | One offline-capable action | Lifecycle, screen size and reconnect |
| CLI | One command with structured output | Exit status, stdout and stderr |
| Automation | One idempotent operation | Dry run and second invocation |
| Library | A minimal public entry point | Consumer compatibility |
| AI application | One bounded input and response | Evaluation fixtures, privacy and cost ceiling |
| Extension | One user-initiated action | Minimum permissions and denied access |
| Self-hosted service | One healthy local deployment | Recovery from restart and backup |
| Infrastructure | One isolated resource plan | Change preview, cost and rollback |
