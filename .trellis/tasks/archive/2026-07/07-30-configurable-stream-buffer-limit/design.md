# Design: Configurable stream buffer limit

## Decision

Use one local frontend preference as the source of the user-selected limit. Send that value on every stream-start RPC; do not persist it in a Pulsar profile or alter broker configuration.

## Data Flow

`SettingsPage` → local storage hook → Zustand session-store cap → stream-start RPC argument → `App` → `stream.Manager` validation → Pulsar Reader/Consumer `ReceiverQueueSize`.

For consumers, the same value sizes a local pending-ID semaphore. A full semaphore pauses receiving until successful acknowledgement releases its slots.

## Boundaries and Compatibility

- The preference is local to the desktop UI, like the existing display preferences.
- Frontend storage normalizes missing or invalid values to 1,000 and clamps user values to 100–10,000.
- Manager callers that omit the new option retain the internal 1,000 default for compatibility; public Wails callers always send the configured value.
- Wails generated bindings are regenerated after adding the RPC arguments.
- Existing sessions retain their current Pulsar client options. Automatically replacing them would unexpectedly interrupt reader position or consumer acknowledgement state.

## Rollback

Revert the frontend setting and Wails argument additions. The manager's zero-value fallback preserves the prior Pulsar client queue behavior for direct internal callers.
