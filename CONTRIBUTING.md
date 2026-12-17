# Contributing to SWEKit

Start with a focused branch and a synthetic example that demonstrates the change. Use Node.js 24+ and Git. Run `npm ci --ignore-scripts` before testing. Use hard tabs for code and spaces where YAML requires them.

Edit the README directly. Edit `manual/guide.md`, `manual/quickstart.md`, the individual skills or the relevant source document for guide content. The generator produces the full guide and the getting started, workflows, configuration, skills and architecture pages.

```sh
npm run guide
npm run guide:check
npm run verify
```

Review the generated diff. Stage only related changes and run `node src/cli.ts privacy-check` before committing. Keep notebook data, credentials, private handoffs and machine paths out of fixtures. Include the checks you ran and any coverage gaps in your pull request.
