# Certificate Restore Safety Plan

1. [x] Extract the smallest testable certificate restoration helper.
2. [x] Replace imported-ID paths with an application-generated owned directory.
3. [x] Integrate with the P0 import transaction, propagate write/persistence errors, and clean owned
   directories on failure.
4. [x] Add traversal, permissions, failure-cleanup, empty-input, and success tests.
5. [x] Re-run P0 tests, then run focused P1 Go tests, `make check`, `make verify`, and
   `git diff --check`.

## Progress

- 2026-07-31: added `internal/settingsbackup.RestoreCertificates` with generated `0700`
  directories, fixed `0600` files, imported-path clearing, and owned-directory cleanup.
- Integrated certificate restoration with the P0 batch transaction. Certificate failures prevent
  persistence; profile-store failures remove only directories generated for the current import.
- Added hostile-ID containment, permissions, partial-write cleanup, empty-material, successful
  three-file restore, persistence-failure cleanup, and executable-directory JSON regression tests.
- Focused race tests, `make check`, `make verify`, `make harness-check`, and `git diff --check`
  pass. Product changes were published to `origin/main` in `7f0a2d4`; Trellis updates remain
  outside that product commit and are included only in the later authorized Trellis cleanup.

## Rollback Point

The helper and its transaction integration are one independently revertible P1 patch. Do not
change the P0 store or RPC semantics.
