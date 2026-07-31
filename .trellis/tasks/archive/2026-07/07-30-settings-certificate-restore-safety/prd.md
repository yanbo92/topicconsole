# Make settings certificate restore reliable

## Goal

Make backups containing TLS material restore into working profiles: certificate failures must be
reported and cleaned up, and imported metadata must not determine filesystem destinations.

## Background

- `app.go:672` passes the imported profile ID into certificate restoration.
- The current helper derives `certs/<profile ID>/...`, so traversal segments can escape the
  intended per-import directory.
- Certificate write errors are ignored and profile creation can continue with incomplete TLS
  material.

## Requirements

- P1-R1. Use an application-generated directory below the configured certificate root. Imported
  IDs and names must never be path components.
- P1-R2. Create private directories and write restored certificate/key files with mode `0600`.
- P1-R3. Propagate directory and file-write errors. Do not persist the batch when embedded
  certificate material cannot be restored.
- P1-R4. Remove only directories owned by the current import when restoration or the associated
  batch persistence fails.
- P1-R5. Add focused tests for traversal/absolute-style IDs, write failure, cleanup, permissions,
  empty certificate material, and successful restore.

## Constraints

- Build on the P0 validated batch-import and result contract; do not weaken or duplicate it.
- Do not add the versioned backup envelope or UI changes here.
- Keep compatibility with the current legacy `connections` document.
- Do not clean unrelated pre-existing certificate directories.
- Do not commit or push unless separately requested.

## Acceptance Criteria

- [x] Every restored certificate path remains within the configured certificate root for hostile
      profile IDs.
- [x] Certificate files use mode `0600`; the import-owned directory is private.
- [x] A certificate or batch-persistence failure is returned and removes only current-import files.
- [x] P0 tests plus focused P1 regression tests, `make check`, `make verify`, and
      `git diff --check` pass.
