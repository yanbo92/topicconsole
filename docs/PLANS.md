# PLANS.md

Execution plans are first-class repo artifacts when a task is too large to fit safely in one prompt or one commit.

## When To Create A Plan

- The work spans multiple sessions or reviewers.
- The work crosses backend, frontend, and docs boundaries.
- The work needs explicit acceptance checks or decision logs.
- The work introduces follow-up debt that should remain visible after merge.

Small changes can stay as ephemeral in-thread plans. Anything durable should live under `docs/exec-plans/`.

## Layout

- Active work: [`exec-plans/active/`](exec-plans/active/README.md)
- Completed work: [`exec-plans/completed/`](exec-plans/completed/README.md)
- Ongoing debt: [`exec-plans/tech-debt-tracker.md`](exec-plans/tech-debt-tracker.md)

## Plan Template

```md
# <short task title>

## Goal
- What success looks like.

## Scope
- Files or subsystems expected to change.

## Steps
1. Step -> verify: exact command or check
2. Step -> verify: exact command or check

## Decisions
- Key tradeoffs made during execution.

## Open Questions
- Anything blocked or deferred.
```

## Rules

- Plans should point at concrete files, commands, and acceptance checks.
- Update the plan when scope changes materially.
- Move finished plans to `completed/` instead of deleting them.
- If a plan leaves debt behind, add it to the tech debt tracker in the same change.
