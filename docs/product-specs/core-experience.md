# Core Experience

## Target User

A developer or operator who needs to inspect or interact with Pulsar clusters quickly from a desktop app without setting up a heavyweight local stack.

## Core Flows

1. Create or switch an environment profile.
2. Add a broker, choose no-auth or static token auth, optionally split admin auth from client auth, and test the connection before saving.
3. Use the top config selector to choose the active Pulsar connection.
4. Select the active connection's tenant and namespace from the left resource tree, then browse and act on topics in the main view.
5. Observe a topic without durable subscription side effects.
6. Consume with a Pulsar subscription when acknowledgements are desired.
7. Search history, inspect decoded messages, and export message buffers.
8. Produce messages or run targeted admin tasks when needed.

## Must-Have Behaviors

- Startup and navigation should feel light.
- The app should connect directly to brokers with no mandatory local server process.
- Credential handling should remain local-first and security-conscious.
- Subscription backlog should be visible from the broker dashboard and namespace summary.
- Timestamp search should use Pulsar message publish time through the reader/client path so it works as a read workflow rather than an admin workflow.
- Pulsar authentication should first support no-auth and static bearer token, including separate client and admin bearer tokens; OAuth2 and mTLS are deferred until they have dedicated product and validation coverage.
- Decoder plugins and Confluent Schema Registry Avro decoding should improve visibility without blocking basic message access.
- Pulsar Schema support is a deferred follow-up and should not block the first stable Pulsar-focused experience.

## UX Guardrails

- Users should always know which profile and broker they are operating against.
- The top bar should be the only persistent config switcher; the left navigation should browse tenants and namespaces for the active config.
- Topic browsing and topic action menus should stay in the main view, not the narrow left navigation.
- Safe read paths should be easy to discover before destructive admin paths.
- Settings flows should make misconfiguration obvious early through validation and connection tests.
