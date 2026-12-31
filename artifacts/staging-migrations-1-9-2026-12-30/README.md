# Staging Migration Artifact — Migrations 1–9 (2026-12-30)

> **NOT AN EXECUTION PERMISSION.** This artifact is a review/handoff bundle for a future, separately approved Staging-only rollout. It is not a request to run migrations and it does not authorize Production, Auth/Secret/Storage/settings changes, deployment, merge, or Migration 10.

## Layout
- `phase-a/migrations/` — migrations 1, 2, 3, 5, 6, 7, 8, 9. Apply only after fresh verified backup and approved prechecks, before `admin-api` staging deploy. The timestamp order is valid: `#1 → #6` and `#3 → #8`.
- `phase-b/migrations/` — migration 4 (`rls_tightening`). **Hold until `admin-api` is deployed on Staging and healthy.** Apply only under a separate owner approval because it removes public direct `coupons/misc/reviews` access.
- `MANIFEST.json` — artifact identity, phase contract, ordered `apply_sequence`, exclusive exclusion of Migration 10.
- `SHA256SUMS` — checksums for all nine SQL files, this README, the checker, and the manifest.
- `verify-artifact.py` — local read-only verifier; no network/database calls.

## Mandatory verification
```bash
cd artifacts/staging-migrations-1-9-2026-12-30
python3 verify-artifact.py
sha256sum -c SHA256SUMS
```
Expected: `VERIFY-ARTIFACT: PASS` and all `OK` lines. If either fails, stop; do not edit/reuse the artifact.

## Migration 10 exclusion
`20261230100000_abandoned_cart_coupon_issue_unique.sql` is not present anywhere in this artifact. The checker validates filename/version/marker/sequence recursively and fails if any appears. This directory never contains Production credentials, dumps, `.env` files, or service-role material.

## Execution boundary
A later rollout must follow `docs/STAGING_MIGRATION_ARTIFACT_2026-12-30.md`: fresh, verified and restore-rehearsed Staging backup; owner approval; phase A through an approved migration runner that records history; `admin-api` staging deploy and health check; then phase B for migration 4; postchecks after every step; stop on first failure. Do not blindly copy this phase layout into one `db push`; phase ordering is intentional.
