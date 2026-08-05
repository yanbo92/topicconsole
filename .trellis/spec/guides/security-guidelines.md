# SECURITY.md

## Secret Handling

- Pulsar client bearer tokens and optional separate Pulsar admin bearer tokens are stored in plaintext in `.topicconsole.json`.
- The app uses `./.topicconsole.json` when it already exists in the current working directory, then checks for `.topicconsole.json` beside the executable, then falls back to `$HOME/.topicconsole.json`.

## Pulsar Authentication

- The first supported Pulsar auth modes are no-auth and static bearer token.
- Static client tokens are stored as named credentials with `auth.mode: "TOKEN"` and `token` in `.topicconsole.json`.
- A named credential may use the same token for admin APIs, no admin auth, or a separate static admin bearer token stored as `adminToken` in `.topicconsole.json`.
- Discovery connectors may read Pulsar tokens from remote environments and save them through the same plaintext profile and credential fields after user confirmation.
- Discovery connectors may also run direct local commands after explicit user
  action. Local execution must not invoke a host shell implicitly, and connector
  loading, validation, and editing must never execute commands.
- OAuth2 token exchange and mTLS are deferred product decisions; do not expose them as supported flows until they have dedicated implementation and validation.

## Sensitive Data Rules

- Do not add real credentials, tokens, certificates, or exported settings files to the repository.
- TLS settings should continue to reference file paths rather than embedding certificate material in repo docs or fixtures.
- Discovery metadata must not persist SSH passwords, private keys, or private-key passphrases.
- If you change import/export behavior, preserve explicit handling for plaintext Pulsar tokens.
- If `ExportSettings(includeSecrets=true)` is touched, treat the resulting JSON as sensitive output and review that path carefully.
- Settings import must restore embedded certificate material through application-generated paths,
  private permissions, and import-owned cleanup. Follow the executable contract in
  [`../backend/settings-certificate-restore.md`](../backend/settings-certificate-restore.md).

## Product Security Expectations

- Keep destructive broker operations explicit in the UI.
- Avoid logging secrets or interpolating them into user-facing errors.
- Mark token-producing discovery steps sensitive so successful stdout is absent
  from progress events and copied run logs.
- Preserve secure defaults when adding auth or TLS options.
- Update this file when secret storage, export behavior, or auth flows change.
