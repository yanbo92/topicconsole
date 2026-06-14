# Core Beliefs

## Repository Beliefs

- `AGENTS.md` is a table of contents. Durable knowledge belongs in versioned docs, not in one giant instruction file.
- The repository should be readable by a new engineer or a coding agent without relying on chat history.
- If a rule matters repeatedly, encode it in repo docs or checks instead of restating it ad hoc.

## Architecture Beliefs

- Keep the Wails boundary thin: `App` orchestrates, `internal/` implements.
- Prefer simple, repo-native abstractions over speculative wrapper layers.
- Validate or normalize data at boundaries instead of letting guessed shapes leak deeper into the system.
- Long-lived processes need explicit ownership and shutdown paths.
- Generated files are derived artifacts. Source-of-truth changes belong in the generating code, not in generated output.

## Product Beliefs

- Lightweight desktop workflows beat heavyweight platform behavior unless there is a clear product need.
- Observer mode and secure local credential handling are not optional details; they are central product guarantees.
- Admin capabilities should remain understandable and explicit, especially when they can mutate cluster state.

## Harness Beliefs

- Prefer progressive disclosure: start from a small map and follow links, rather than dumping every rule into context.
- Keep plans executable with concrete verification steps.
- Score the harness honestly. A visible red or yellow status is better than pretending a missing test or workflow exists.
