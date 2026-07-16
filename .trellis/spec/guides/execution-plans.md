# Execution Plans

> **Durable multi-session work lives in Trellis tasks, not in freeform plan files.**

## When work needs a durable plan

- It spans multiple sessions, commits, or reviewers.
- It crosses backend, frontend, and spec boundaries.
- It needs explicit acceptance checks or a decision log.
- It leaves follow-up debt that should stay visible after merge.

## Where it goes now

Create a Trellis task:

```bash
python3 ./.trellis/scripts/task.py create "<title>" --slug <name>
```

A task owns `prd.md` (requirements + acceptance), optional `design.md` (technical design),
and optional `implement.md` (ordered steps with verify checks). That replaces the old
freeform exec-plan template. See `.trellis/workflow.md` for the full lifecycle.

Small changes can still stay as ephemeral in-thread plans — anything durable becomes a task.

## Historical plans

Legacy freeform execution plans that predate Trellis are kept as frozen historical records
under `.trellis/tasks/archive/`. They are point-in-time history, not active tasks.
