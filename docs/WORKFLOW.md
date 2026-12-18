# How we build each stage

Tirion must be the main AI tool (hackathon rule), so the split is:

| Who | Does |
|---|---|
| Claude | Writes the stage spec, the acceptance tests and the Tirion prompt; reviews Tirion's code and fixes small issues; writes config and docs |
| Tirion | Writes the implementation until the acceptance tests pass |
| Dhruv | Runs Tirion, checks the result, merges |

Commit tags show who wrote what: `[tirion]`, `[claude]`, `[human]`.

## The loop for stage N
1. **Claude** pushes branch `stage-N-name` containing:
   - `docs/stages/stage-N.md` – the spec
   - `**/tests/acceptance/*.test.ts` – failing tests that define "done" (Tirion must not edit them)
   - `docs/stages/stage-N.tirion.md` – the prompt to give Tirion
2. **You** get the branch:
   ```bash
   git fetch origin
   git checkout stage-N-name
   npm install
   npm run infra:up        # from stage 1 on
   ```
3. **You** open Tirion (desktop or terminal) in the repo folder and paste the whole of `docs/stages/stage-N.tirion.md`. Let it work. If it stops early, tell it: `Continue until npm run typecheck and npm test both pass. Do not edit tests/acceptance.`
4. **You** check: `npm run typecheck && npm test` passes, then:
   ```bash
   git add -A
   git commit -m "[tirion] stage N: <what it built>"
   git push
   ```
5. **You** tell Claude "stage N pushed". Claude reviews, fixes small issues in `[claude]` commits and tells you if anything needs another Tirion pass.
6. **You** open a PR from `stage-N-name` into `main`, wait for CI and the SonarQube check to go green, then merge.

## If something goes wrong
- Tirion edits an acceptance test → `git checkout main -- path/to/test` (or the branch version) and tell Tirion it is not allowed.
- Quality gate fails → open the SonarQube link in the PR check, paste the issues to Tirion: `Fix these SonarQube issues without changing behaviour: ...`
- Stuck for more than ~45 minutes → tell Claude; we cut scope rather than slip the plan.
