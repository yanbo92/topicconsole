# Export filtered stream messages

## Goal

Let users explicitly choose whether a live-stream export contains the messages currently visible after column filtering or the complete in-memory message buffer.

## Background

- `StreamPane` derives the visible list as `messages = applyColumnFilter(allMessages, filter)` but currently passes `allMessages` to both export actions (`frontend/src/widgets/stream-pane/ui/StreamPane.tsx:143`, `frontend/src/widgets/stream-pane/ui/StreamPane.tsx:328`, `frontend/src/widgets/stream-pane/ui/StreamPane.tsx:331`).
- The export serializer is already shared and accepts an explicit `PulsarMessage[]`; changing the caller is sufficient (`frontend/src/shared/lib/exportMessages.ts:14`, `frontend/src/shared/lib/exportMessages.ts:19`).
- Search results do not expose the live-stream column filters and are outside this mismatch.

## Requirements

- R1: The live-stream export menu must offer both export scopes: the currently visible filtered messages and the complete in-memory message buffer.
- R2: Both scopes must support JSON and CSV. Filtered export must use exactly the visible filtered list in its current order; full export must use `allMessages` in its current order.
- R3: The export control must remain available whenever the full in-memory buffer is non-empty. Filtered export actions must be disabled when filters exclude every buffered message; full export actions must remain available.
- R4: When no filter is active, avoid presenting redundant filtered/full scopes because both contain the same messages; retain the existing JSON and CSV choices for the full buffer.
- R5: Keep the existing JSON/CSV formats and browser-download mechanism unchanged.

## Acceptance Criteria

- [x] AC1 (R1, R2): With a filter that matches a subset, the menu exposes filtered JSON/CSV actions and full-buffer JSON/CSV actions.
- [x] AC2 (R2): Filtered JSON and CSV actions receive only the visible subset in visible order.
- [x] AC3 (R2): Full-buffer JSON and CSV actions receive every buffered message in its current order.
- [x] AC4 (R3): With buffered messages but zero visible matches, full-buffer actions remain enabled and filtered actions are disabled.
- [x] AC5 (R4): With no active filter, the menu presents only the existing full-buffer JSON and CSV actions.
- [x] AC6 (R5): Existing JSON/CSV schemas, filenames, and download implementation are not changed.
- [x] AC7: User-facing export scope labels are available in both Chinese and English.
- [x] AC8: Frontend lint and production build pass.

## Out of Scope

- Search-result export changes.
- Filename sanitization, CSV formula-injection protection, native save dialogs, unrelated localization cleanup, or export notifications.
