# PR_CHECKLIST — PHASE_02 Remediation R4 (authoring agent fills Yes/No; reviewer re-verifies)

Cycle: **R4** · Scope: **documentation-remediation delivery** · Date: 2026-12-23
**Rule: the authoring agent does not merge this PR and does not self-accept.**

## 1) Integrity

- [x] `PHASE_02/SHA256SUMS-PHASE_02.txt` was rebuilt from final bytes **after the last content edit**; sorted byte-wise; **6 unique entries**.
- [x] `sha256sum -c SHA256SUMS-PHASE_02.txt` → **6/6 OK** (see `verification-manifest-check.txt`).
- [x] Unified diff `PHASE_02_REMEDIATION_R3.diff` applies cleanly to the pre-R3 baseline and reproduces the six docs byte-for-byte (`verification-diff-repro.txt`).
- [x] Query hashes: **32/32** recomputed vs recorded SHA-256 blocks (`verification-query-hashes.txt`; corrected `[a-f]` class; earlier 29/29 undercount disclosed).
- [x] Frozen artifacts re-hashed in place; all match pins (`frozen-artifacts.txt`). No accepted artifact modified.
- [x] No `.env*`, `*.pem`, `*.key`, `*.p12`, credentials, tokens, passwords, or secret env files in staged paths (see security §4).

## 2) Correctness

- [x] SPEC §۰-ج: Group A covers session/current_user, attrs, recursive membership (INHERIT/SET), PUBLIC grants, effective DML/TRUNCATE, CREATE/TEMP, sequence, SECDEF/EXECUTE, ownership; Group B carries parameter schemas/scope limits/timeout/output-hash/minimization/expected/failure columns.
- [x] G1 offline; G2 transport-first with **zero** DB session/query; P-PROV only after G1+G2 PASS; RQ only post-P-PROV (identity not proven by RQ).
- [x] Sign-off §۰-ز: three canonical `YK-ATTEST|v1|…` payloads; detached signatures on the payloads; chain-binding fields present; `SIGNOFF_CHAIN_MANIFEST`; ordering Operator→Reviewer→Owner; no self-approval; no manifest-only authentication.
- [x] Trust bootstrap: pre-P0 out-of-band fingerprint verification; per-fingerprint method/scope/expiry/revocation; distinct keys; Reviewer ≠ Owner; ChatGPT cannot sign.
- [x] D7: expiry mandatory; exception ⇒ DEFER/residual risk (never PASS); no indefinite exception.
- [x] Counts: 146 unique rows; 133/5/8; N4b BLOCKED_BY_OWNER_DECISION; D1–D13 unselected; ERRATA-R14/R15/R16 OPEN; ERRATA-R21 RETAINED.
- [x] REPORT §12: exactly one status = READY_FOR_INDEPENDENT_REVIEW; §13: R3 requires no new operational authorization; OAR-21..24 present; no claim of T/H1 authorization anywhere.
- [ ] Independent auditor verdict on this content — **pending** (blocking merge).
- [ ] Owner decision — **pending** (blocking any operational path).

## 3) Scope

- [x] Only PHASE_02 docs + manifest + `audit/evidence/PHASE_02_R4/**` are in this PR; no storefront files; no Phase 01 accepted artifacts; no new Candidate; no v5.22; no host/permission changes.
- [x] No Production/Supabase/SQL/migration/backup/restore performed or implied.
- [x] Denied-write probes confined to Drill-on-disposable guidance (documentation), never executed here.
- [x] Delivered via dedicated branch `remediation/r4-phase02-evidence` (never main/master) — set at commit time per §scope.

## 4) Security

- [x] Zero secrets/keys/tokens/credentials in this PR (path inventory reviewed).
- [x] No network/DB calls; no connection strings; no PGPASSFILE/PGPASSWORD handling here.
- [x] No release of Owner authorization; silence ≠ approval; all OAR pending.
- [x] Connected apps (google_drive/supabase) not used to publish/publish-adjacent actions.

## 5) Evidence completeness

- [x] Unified diff (pre-R3 → final): `audit/evidence/PHASE_02_R4/PHASE_02_REMEDIATION_R3.diff` (sha256 `b95da4fb…`).
- [x] Changed-file hashes: §3 of INDEPENDENT_REVIEW_PACKET.md + `PHASE_02/SHA256SUMS-PHASE_02.txt`.
- [x] Query hashes + re-verifiable helper: `verify_query_hashes.py` (32/32; exit 0).
- [x] Verification outputs: `verification-manifest-check.txt` · `verification-query-hashes.txt` · `verification-diff-repro.txt` · `frozen-artifacts.txt`.
- [x] Unresolved findings: `UNRESOLVED_FINDINGS.md`.
- [x] PR checklist: this file.
- [x] No operational test outputs exist — **none were run**; any such output would be fabricated, and there is none.

## 6) Merge policy

- [x] Authoring agent will **not** merge; will not push to protected branches; will not bypass branch protection.
- [ ] **Independent auditor reviews the actual PR diff + evidence** (not the summary).
- [ ] **Owner decides** on merge and on any subsequent operational step.
