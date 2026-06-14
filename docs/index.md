# Docs Index

`AGENTS.md` is the entry map. This `docs/` tree is the repository-local system of record for durable context.

## Suggested Read Order

1. [../ARCHITECTURE.md](../ARCHITECTURE.md)
2. [PRODUCT_SENSE.md](PRODUCT_SENSE.md)
3. [FRONTEND.md](FRONTEND.md)
4. [SELF_TEST.md](SELF_TEST.md)
5. [RELIABILITY.md](RELIABILITY.md)
6. [SECURITY.md](SECURITY.md)
7. [PLANS.md](PLANS.md)

## Directory Map

| Path | Purpose |
| --- | --- |
| [`design-docs/`](design-docs/index.md) | Design intent, architecture taste, and repo-level invariants. |
| [`exec-plans/`](PLANS.md) | Active plans, completed plans, and tracked tech debt. |
| [`generated/`](generated/README.md) | Reserved for generated repo reference artifacts. |
| [`product-specs/`](product-specs/index.md) | Product behavior and user-facing expectations. |
| [`references/`](references/index.md) | External systems and upstream docs worth linking into repo context. |
| [`FRONTEND.md`](FRONTEND.md) | Frontend structure and editing rules. |
| [`SELF_TEST.md`](SELF_TEST.md) | Browser-driven smoke test workflow for Codex. |
| [`PLANS.md`](PLANS.md) | How to write and maintain executable plans in this repo. |
| [`PRODUCT_SENSE.md`](PRODUCT_SENSE.md) | Product principles that should steer implementation choices. |
| [`QUALITY_SCORE.md`](QUALITY_SCORE.md) | Honest scorecard of harness and testing maturity. |
| [`RELIABILITY.md`](RELIABILITY.md) | Runtime stability expectations and current safeguards. |
| [`SECURITY.md`](SECURITY.md) | Secret handling and security-sensitive behavior. |

## Maintenance Rules

- Add repo-local context here when it repeatedly shows up in reviews, chat, or prompts.
- Prefer small, cross-linked docs over one large instruction blob.
- When code changes invalidate a document, update the doc in the same change.
- If a workflow is important enough to repeat, give it a stable file path here instead of relying on conversational memory.
