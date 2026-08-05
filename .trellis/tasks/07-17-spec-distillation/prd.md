# Distill migrated specs to Trellis quality bar

## Goal

Bring `.trellis/spec/` from "faithfully relocated docs" up to Trellis's spec-quality bar for an
existing repo (Trellis "接入存量项目" scenario 2 + `trellis-update-spec` writing principles):
each rule is **具体** (real paths + real good/bad code examples), **说清为什么**, **写清类型**,
**低耦合** (one file = one topic), and **traceable to real code**.

## Background

Created by the docs→.trellis migration (`.trellis/tasks/07-17-docs-to-trellis-migration`). That
task relocated all `docs/` content into `.trellis/` verbatim. Relocation is complete; this task
does the **distillation** that relocation deliberately did not.

On 2026-07-19 this task also absorbed the remaining scope of the generated
`00-bootstrap-guidelines` task. Backend guideline bootstrapping and spec distillation are one
deliverable; they should not be tracked twice.

## Current Gaps (revalidated 2026-07-19)

1. **frontend** — `.trellis/spec/frontend/index.md` is still a monolithic file (Directory Roles /
   Editing Rules / Read-Only Display Mode / Discovery Model / Shell Navigation / High-Value Files
   all in one). Violates 低耦合. It is also mostly descriptive; the normative parts lack good/bad
   code examples.
2. **backend** — `.trellis/spec/backend/index.md` still marks 5 files "To fill":
   `directory-structure`, `database-guidelines`, `error-handling`, `quality-guidelines`,
   `logging-guidelines`. No real patterns from `internal/*` are captured yet. This is the biggest
   gap.
3. **guides** — cross-cutting guides are acceptable as-is and are outside this task unless a
   link must change because a spec file moved.

## Requirements

1. **frontend decomposition** — split `spec/frontend/index.md` into focused layer files, e.g.
   `directory-structure.md`, `editing-rules.md`, `state-and-data.md`; keep `index.md` as the
   entry point (pre-dev checklist + links + high-value files) and `avro-local-schema-ui.md` as-is.
   Convert descriptive sections into normative rules with good/bad TSX examples cited to
   `frontend/src/*`.
2. **backend extraction** — extract real patterns from `internal/*` into the backend placeholders,
   citing concrete file paths:
   - `directory-structure.md` — the `internal/*` package map + Wails boundary (`App` orchestrates).
   - `error-handling.md` — `internal/apperr` structured errors + the `toApiError()`-style surface.
   - `logging-guidelines.md` — actual logging conventions (if any; if the app has no structured
     logger yet, say so honestly rather than invent rules).
   - `quality-guidelines.md` — idioms: explicit context deadlines, goroutine ownership/shutdown,
     cache rebuild-from-source, derived `wailsjs` output (cross-ref `reliability-guidelines.md`).
3. **database-guidelines** — this is a desktop app persisting JSON in `.topicconsole.json`
   (`internal/profile`, `internal/config`); there is **no SQL database**. Per scenario 2
   ("不要填满所有模板：错误模板比空模板危害更大"), do NOT fabricate DB rules. Either replace this
   file with a "persistence/local-storage" guideline grounded in the JSON profile model, or drop
   the file and remove it from the backend index + `check-harness.sh`.
4. Cite a real source file for every rule. Delete any rule that cannot be traced to real code.
5. Keep `check-harness.sh` consistent with any frontend/backend file renames or additions.

## Acceptance Criteria

- [ ] `spec/frontend/` is decomposed into single-topic files; `index.md` links them.
- [ ] Each backend guideline cites real `internal/*` paths and includes at least one good/bad or
      real code example where applicable.
- [ ] No fabricated rules (especially no fictional database layer).
- [ ] `make harness-check` and `make verify` stay green.
- [ ] A reviewer can trace every spec rule to a real source file.

## Notes

- Consider using the `trellis-spec-bootstrap` skill to generate a first cut from real code, then
  human-review and prune.
- Related: `.trellis/spec/guides/reliability-guidelines.md`, `.trellis/spec/guides/core-beliefs.md`,
  `ARCHITECTURE.md` (Backend Package Map is a strong starting point for `directory-structure.md`).
