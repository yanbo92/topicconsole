# Certificate Restore Safety Design

## Boundary

Keep native file selection in `app.go`. Put the certificate restore primitive in a focused,
testable backend helper rather than expanding the Wails method with filesystem details.

## Restore Contract

1. Detect whether the profile contains embedded certificate material.
2. Create one application-generated directory below the configured certificate root.
3. Write only the known filenames (`ca.pem`, `client-cert.pem`, `client-key.pem`) with mode `0600`.
4. Return a copied profile containing only generated certificate paths.
5. On write or associated batch-persistence failure, remove the owned directory and return the
   error without changing stored profiles.

Imported IDs are data identifiers only. They do not participate in directory or filename
construction.

## Scope Boundary

P0 establishes complete validation, conflict handling, atomic profile persistence, and the RPC
result. This child extends that transaction with reliable certificate restoration while preserving
all P0 behavior.
