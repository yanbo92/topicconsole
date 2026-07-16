# Guides

> **Purpose**: Cross-cutting knowledge that steers implementation across packages and layers.
> Start here, then follow links into the package specs (`../frontend/`, `../backend/`).

---

## Suggested Read Order

1. [Core Beliefs](./core-beliefs.md) — operating principles and architecture taste (the anchor)
2. [Product Sense](./product-sense.md) — product principles that steer implementation choices
3. [Core Experience](./core-experience.md) — core user flows and product guardrails
4. [Security Guidelines](./security-guidelines.md) — secret handling and security-sensitive behavior
5. [Reliability Guidelines](./reliability-guidelines.md) — runtime stability expectations and invariants
6. Frontend package: [`../frontend/index.md`](../frontend/index.md) — frontend structure and editing rules
7. [Self-test Guide](./self-test-guide.md) — browser-driven smoke test workflow
8. [Quality Scorecard](./quality-scorecard.md) — honest maturity scorecard (living status)
9. [Pulsar Reference](./pulsar-reference.md) — local Pulsar commands, REST API, Go client
10. [Execution Plans](./execution-plans.md) — where durable multi-session work lives now
11. Thinking guides: [Code Reuse](./code-reuse-thinking-guide.md) · [Cross-Layer](./cross-layer-thinking-guide.md)

---

## All Guides

| Guide | Purpose |
|-------|---------|
| [Core Beliefs](./core-beliefs.md) | Agent-facing operating principles and architecture taste |
| [Product Sense](./product-sense.md) | Product principles that steer implementation choices |
| [Core Experience](./core-experience.md) | Core user flows and product guardrails for the desktop client |
| [Security Guidelines](./security-guidelines.md) | Secret handling and security-sensitive behavior |
| [Reliability Guidelines](./reliability-guidelines.md) | Runtime stability expectations and current safeguards |
| [Self-test Guide](./self-test-guide.md) | Browser-driven smoke test workflow through Wails dev mode |
| [Quality Scorecard](./quality-scorecard.md) | Honest scorecard of harness and testing maturity |
| [Pulsar Reference](./pulsar-reference.md) | External Pulsar facts: local standalone, commands, REST, Go client |
| [Execution Plans](./execution-plans.md) | When durable multi-session work needs a plan, and where it lives |
| [Code Reuse Thinking Guide](./code-reuse-thinking-guide.md) | Identify patterns and reduce duplication |
| [Cross-Layer Thinking Guide](./cross-layer-thinking-guide.md) | Think through data flow across layers |

---

## Thinking Guides

**Most bugs and tech debt come from "didn't think of that"**, not from lack of skill. The two
thinking guides below help you ask the right questions before coding.

### Quick Reference: Thinking Triggers

#### When to think about cross-layer issues

- [ ] Feature touches 3+ layers (API, Service, Component, Database)
- [ ] Data format changes between layers
- [ ] Multiple consumers need the same data
- [ ] You're not sure where to put some logic
- [ ] You are adding an event kind, JSONL record, RPC payload, or config field
- [ ] UI / command code starts casting raw payload fields directly

→ Read [Cross-Layer Thinking Guide](./cross-layer-thinking-guide.md)

#### When to think about code reuse

- [ ] You're writing similar code to something that exists
- [ ] You see the same pattern repeated 3+ times
- [ ] You're adding a new field to multiple places
- [ ] **You're modifying any constant or config**
- [ ] **You're creating a new utility/helper function** ← Search first!
- [ ] Two files read the same untyped payload field with local casts
- [ ] Multiple branches update the same derived state from `kind` / `action`

→ Read [Code Reuse Thinking Guide](./code-reuse-thinking-guide.md)

### Pre-Modification Rule (CRITICAL)

> **Before changing ANY value, ALWAYS search first!**

```bash
grep -r "value_to_change" .
```

This single habit prevents most "forgot to update X" bugs.

---

## How to Use This Directory

1. **Before coding**: skim the relevant guide from the read order above.
2. **During coding**: if something feels repetitive or complex, check the thinking guides.
3. **After bugs**: add new insights to the relevant guide (learn from mistakes).

**Core Principle**: 30 minutes of thinking saves 3 hours of debugging.
