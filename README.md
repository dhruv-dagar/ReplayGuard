# ReplayGuard

ReplayGuard is a Night Shift project for testing order handlers under retries and interruptions. The planned workflow reproduces a failure, asks Tirion for a repair and checks the result against the original experiment.

## Stage 0 · Runtime check

With Node.js 22.18 or later and npm, run the following from the repository root.

```sh
npm ci
npm run check
```

The check prints the Omega CLI version and runs a two-role handoff using scripted providers. It needs no API key. This checks message delivery inside Omega. It does not exercise an order handler or prove that a live model can repair one.

See [manual verification](STAGE-0.md) for the review checklist.

## Development tools

Codex prepared the environment, offline checks and review notes. Tirion is being evaluated in a separate disposable workspace for the live coding workflow. The offline checks do not call Tirion or SonarQube.

[MIT licence](LICENSE)
