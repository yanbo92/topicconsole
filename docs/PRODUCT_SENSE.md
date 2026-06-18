# PRODUCT_SENSE.md

## Product Promise

PulsarDesk should feel like a lightweight developer tool, not a heavy Pulsar control plane. The README establishes the core promise: direct broker connectivity, fast startup, low side effects, and secure local credential handling.

## Principles To Preserve

- Prefer clarity over configurability that users did not ask for.
- Keep the app usable as a self-contained desktop binary without requiring Docker, a JVM, or a hosted control plane.
- Observer mode is a core differentiator and must remain easy to find and safe to use.
- Credentials should remain local-first and out of plain repo or app config files.
- Feature work should keep common developer workflows fast: connect, inspect, search, consume, produce, and adjust settings without mode confusion.
- Keep shell navigation roles distinct: choose the active config in the top bar, pick tenants and namespaces in the left navigation, and act on topics in the main view.

## Key User Jobs

1. Create and switch between environment-scoped profiles such as prod, staging, and dev.
2. Add brokers, test connectivity, and manage multiple credentials per broker.
3. Browse the active config's tenants and namespaces without also switching configs in the same navigation surface.
4. Inspect topics and messages without durable subscription side effects when desired.
5. Use a Pulsar subscription intentionally when acknowledgement/cursor behavior is wanted.
6. Search, decode, and export messages with enough context to debug real systems.
7. Perform focused admin tasks without turning the app into an all-purpose platform console.

## Product Guardrails

- Secrets should not leak into `profiles.json`, logs, or screenshots.
- Admin actions should remain explicit and reversible where possible.
- Schema Registry support and decoder plugins are additive helpers; raw message access must still work without them.
- Pulsar Schema should be designed as a dedicated follow-up instead of being mixed into unrelated Avro or decoder plugin changes.
- Settings flows should continue to support "test before save" behavior for broker connectivity.

## Non-Goals For This Repo

- Running or provisioning Pulsar clusters
- Multi-user cloud collaboration features
- A general-purpose enterprise governance console
