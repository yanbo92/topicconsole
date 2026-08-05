# PRODUCT_SENSE.md

## Product Promise

TopicConsole should feel like a lightweight developer tool, not a heavy Pulsar control plane. The README establishes the core promise: direct broker connectivity, fast startup, low side effects, and secure local credential handling.

## Principles To Preserve

- Prefer clarity over configurability that users did not ask for.
- Keep the app usable as a self-contained desktop binary without requiring Docker, a JVM, or a hosted control plane.
- Observer mode is a core differentiator and must remain easy to find and safe to use.
- The default workspace should be read-only. Actions that create topics, delete topics, produce messages, create or move subscription cursors, or acknowledge messages should be hidden until the user explicitly enables management actions in Settings.
- Credentials should remain local-first and out of plain repo or app config files.
- Feature work should keep common developer workflows fast: connect, inspect, search, consume, produce, and adjust settings without mode confusion.
- Keep shell navigation roles distinct: browse saved configs in the left navigation, let workspace tabs carry their own profile context, and act on topics in the main view without forcing a global profile mode.

## Key User Jobs

1. Create and manage environment-scoped profiles such as prod, staging, and dev.
2. Add brokers, test connectivity, and manage multiple credentials per broker.
3. Browse tenants and namespaces across saved configs without first switching the whole app into a different profile mode.
4. Inspect topics and messages without durable subscription side effects when desired.
5. Use a Pulsar subscription intentionally when acknowledgement/cursor behavior is wanted.
6. Search, decode, and export messages with enough context to debug real systems.
7. Perform focused admin tasks without turning the app into an all-purpose platform console.

## Product Guardrails

- Secrets should not leak into logs or screenshots; `.topicconsole.json` intentionally stores local credentials in plaintext and may live in the current working directory, beside the executable, or in the user's home directory.
- Admin actions should remain explicit and reversible where possible.
- Read-only mode is a UI safeguard, not an authorization boundary. Backend methods still rely on the configured Pulsar credentials and cluster ACLs for real enforcement.
- Schema-based decoding is an additive helper; raw message access must still work without it.
- Pulsar Schema should be designed as a dedicated follow-up instead of being mixed into unrelated Avro decoding work.
- Settings flows should continue to support "test before save" behavior for broker connectivity.

## Non-Goals For This Repo

- Running or provisioning Pulsar clusters
- Multi-user cloud collaboration features
- A general-purpose enterprise governance console
