# Settings Import Hardening Parent Plan

The parent has no direct product-code implementation.

1. [x] Complete and integrate P0 `settings-import-atomicity`.
   - Verify complete prevalidation, unique IDs, conflict semantics, atomic persistence, rollback,
     result counts, and end-to-end cancellation without profile reload or toast.
2. [x] Complete and integrate P1 `settings-certificate-restore-safety`.
   - Verify reliable certificate restoration, containment, permissions, failure propagation, and
     cleanup without weakening P0 import semantics.
   - Re-run P0 regression tests.
3. [x] Complete and integrate the final user-selected P2 scope.
   - Verify export cancellation, zero-import behavior, generated bindings, and focused regressions.
   - Re-run P0 and P1 regression tests.
4. [x] Perform the parent integration review.
   - Record requirements outside the final scope as deferred.
   - Run focused tests, `make check`, `make verify`, and `git diff --check`.
   - Archive the parent only after all children are complete.
