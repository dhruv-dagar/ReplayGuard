# Stage 0 · Environment review

Use Node.js 22.18+ (tested with 24.24.0), npm and Git. In a fresh clone with the stage branch checked out, run

```sh
git branch --show-current
git rev-parse --short HEAD
node --version
npm ci
npm run check
git status --short
```

Expect branch `stage/0-environment`, Omega 1.4.2, one passing test, no failures and no tracked changes. Check that HEAD matches the revision proposed for review.

## What the automated test covers

The real Omega runtime executes two roles with local scripted responses. The investigator creates evidence carrying a unique ID. The verifier reads the actual user message delivered by Omega. It must distinguish missing, single and duplicate effects and reject an unrelated ID. A scripted provider keeps the test repeatable and free. This is a wiring test only. No external model or SonarQube credentials are required to repeat it.

## Acceptance

- [ ] Clean installation and offline handoff pass on the reviewed commit.
- [ ] Separate evidence shows a live Tirion edit in a disposable workspace.
- [ ] SonarQube Cloud is connected and the first main analysis is inspected. Recheck main after merge.
- [ ] Confirm manual review for this revision. Any subsequent code change requires another review.

A failing check keeps the branch open. Share the failing command and redacted output. Never include API keys or sign-in links.

Codex prepared the Stage 0 tooling checks. Track Tirion development separately and disclose additional tools in the final README.
