# QUALITY_SCORE.md

This scorecard is intentionally honest. It should help decide where harness work pays off next.

| Area | Score | Notes |
| --- | --- | --- |
| Repository map and cross-links | Green | `AGENTS.md`, `ARCHITECTURE.md`, and `.trellis/spec/` now give a stable entry path. |
| Durable plan storage | Green | `.trellis/tasks/` exists and is versioned. |
| Mechanical harness validation | Green | `make harness-check` verifies the expected doc structure. |
| Backend automated testing | Yellow | `make check` exists, but the repo currently has little visible Go test coverage. |
| Frontend automated testing | Red | Lint and build exist, but there is no dedicated frontend interaction test suite. |
| UI smoke validation | Yellow | `make dev` plus `.trellis/spec/guides/self-test-guide.md` gives a repeatable Codex browser smoke path, but it is still manual. |
| Generated binding hygiene | Yellow | `make generate` exists; correctness still depends on humans and agents remembering to run it. |
| Doc freshness enforcement in CI | Yellow | Local harness checks exist, but no dedicated CI job or stale-doc scanner is in repo yet. |

## Next High-Leverage Improvements

1. Add a small automated browser smoke script for the main shell and settings flow.
2. Add focused Go tests around profile persistence, secret fallback, and broker/session lifecycle.
3. Run `make harness-check` in CI so doc structure drift is caught automatically.
