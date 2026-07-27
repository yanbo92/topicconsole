# Configure per-message JSON payload export

## Goal

Add a user setting that lets per-message JSON exports contain the business
payload when the message value is valid JSON, instead of always serializing the
complete `PulsarMessage` envelope.

## Background

- `frontend/src/shared/lib/exportMessages.ts` currently serializes the complete
  `PulsarMessage` for every file produced by the per-message JSON export.
- Message values are strings and are not guaranteed to contain valid JSON.
- The existing Settings page stores comparable global frontend preferences in
  `localStorage` through small shared hooks.
- Aggregate JSONL and CSV are analysis-oriented formats and are not part of this
  behavior change.

## Requirements

1. Add a global setting on the Settings page for payload-only per-message JSON
   export.
2. Persist the setting locally using the existing frontend preference pattern.
3. Default the setting to enabled when no preference has been saved.
4. When enabled and a message's full value is valid JSON, serialize the parsed
   JSON value as the entire file content; do not include topic, message ID,
   timestamp, key, headers, or decode diagnostics in that file.
5. When enabled and a message's full value is not valid JSON, fall back for that
   file to the complete serialized `PulsarMessage` envelope. Mixed batches may
   therefore contain both payload-only and envelope-shaped JSON files.
6. Keep the existing export directory and collision-resistant filenames so
   exported files remain traceable and cannot overwrite each other.
7. Apply the setting consistently to stream and search per-message JSON exports.
8. Do not change aggregate JSONL or CSV serialization.
9. Localize the new setting label and description in Chinese and English.

## Acceptance Criteria

- [x] The Settings page exposes a persisted payload-only JSON export setting.
- [x] The setting is enabled when no preference has been saved.
- [x] With the setting disabled, per-message files remain complete serialized
      `PulsarMessage` objects.
- [x] With the setting enabled, valid JSON values are written as formatted JSON
      payloads without message-envelope fields.
- [x] With the setting enabled, non-JSON values fall back per file to complete
      serialized `PulsarMessage` objects.
- [x] Stream and search exports use the same setting and serialization helper.
- [x] JSONL and CSV output are unchanged.
- [x] Mixed JSON/non-JSON selections export successfully without creating
      invalid or partially written files.
- [x] Focused frontend serialization tests, lint, and build pass.

## Out Of Scope

- Changing native directory selection or backend file-write behavior.
- Changing aggregate JSONL or CSV fields.
- Recovering original binary Pulsar payload bytes that are not retained by the
  frontend message model.

## Technical Notes

- Use the complete value shown by the message detail view
  (`detailValue ?? value`). Search projections can place only the matched
  fragment in `value` while retaining the complete decoded payload in
  `detailValue`.
- Keep JSON validation and serialization in
  `frontend/src/shared/lib/exportMessages.ts`; do not change the Wails RPC or Go
  filesystem boundary.
- Follow the existing shared local-preference hook pattern and synchronize open
  views through the browser `storage` event plus a custom same-window event.

## Verification

- `make verify` passed, including the new frontend serialization tests, Go
  tests, frontend lint, and TypeScript/Vite production build.
- The serialization tests cover full JSON value export, non-JSON envelope
  fallback, and the disabled-setting envelope path.
- The user manually verified native per-message exports against the local
  `persistent://public/default/json-export-test` topic containing valid JSON
  objects, arrays, scalars, and a non-JSON fallback message.
- The Wails browser endpoint was started at `http://localhost:34115/`, but no
  browser instance was available in this session for an automated Settings-page
  interaction smoke test.
