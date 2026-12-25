# PR_CHECKLIST — PHASE_02_R5/R6/R7 (2026-12-24 → 2026-12-25)

**Scope:** documentation-only remediation of the independent audit verdicts (R4 NEEDS REMEDIATION 2026-12-24 → R5/R6 second round → R7 third round 2026-12-25). No operational action is taken or authorized. H1 = BLOCKED · T = BLOCKED · Production = FORBIDDEN.

- [x] Delivery is on the existing PR #1 branch `remediation/r4-phase02-evidence` (R5 superseded-branch commits cherry-picked as f8523f4/ddf3475; R6 = 46b8b7f/901e164/a11cee3). **Commits f8e742e→0c59033 pushed to origin 2026-12-25 (UTC) on explicit Owner instruction** (8 commits; PR #1 updated). **R7 commits pushed 2026-12-25 (UTC) on explicit Owner instruction ("پوش کن"), after the committed pre-push verification pack (`verification-pre-push-report.txt`).** Token used as one-shot credential, not stored; rotation = Owner action (overdue). `main` untouched; no force-push.
- [x] No deletion or rewrite of R4 commits/fixes; R5 changes are additive/corrective only.
- [x] **R5-F1:** acyclic manifest/attestation model in §۰-ز (M0/M1/gate_report/operator→reviewer→owner/M2/gate_report.append/AGGREGATE); scopes and exceptions enumerated; forbidden edges enumerated.
- [x] **R5-F2:** V4a/V4b/V4c rebuilt from authoritative catalogs incl. PUBLIC ACLs (grantee=0, aclexplode); V4b view dependency removed; effective privileges covered (V5–V9).
- [x] **R5-F3:** V3 — no depth ceiling; path-based cycle breaking; `via_inherit`/`set_path_only`/`via_admin_option` tracked; PG16/17 only; incomplete ⇒ BLOCKED.
- [x] **R5-F4:** V5 covers r/p/v/m/f (table/partitioned/view/matview/foreign table) for current_user and PUBLIC; V6a/V6b cover effective DDL.
- [x] **R5-F5:** C2a/C2b/C3a — identifier placeholders + strict allowlist + correct identifier quoting; SHA-256 chunk comparison on `row_to_json(t)::text` (LF-normalized, runner-side); MD5 / string_agg(::text) removed; C2 valid only same server major 16/17, else DEFER.
- [x] **R5-F6:** Group B Gate 6/Gate 7 coverage — C1g/C1h/C1i/C1j/C1k/C1l (RLS, pg_policy, triggers, constraints, indexes, view defs) + C4d (SECDEF/proconfig/owner/pub_exec) + C4g (membership admin/inherit/set) + C4h (partition bounds) + C4b (extensions); per-query parameters/scope/timeout/output-cap/output-hash/failure-defer recorded in the §۰-ج table.
- [x] **R5-F7:** manifest rebuilt after last PHASE_02 change; `sha256sum -c` → 6/6 OK (`verification-manifest-check.txt`).
- [x] **R5-F8:** all six PHASE_02 docs synced (query ranges 49, RQ+V1..V10c, C1a..C1l+C2a..C4h, R5 notes); N1–N145 matrix unchanged (146 rows; 133/5/8) — no evidence for reclassification, so none applied.
- [x] **R5-F9:** real validations executed and logged: `verification-query-hashes.txt` (49/49), `verification-query-syntax.txt` (49/49 libpg_query parse, PG17 grammar; 0 DB connections), `verification-dependency-order.txt` (DAG, exit 0), `forbidden-construct-scan.txt` (no MD5/string_agg in query texts), `verification-manifest-check.txt` (6/6), `frozen-artifacts.txt` (7/7 OK — re-verified on a FRESH CLONE of the committed branch after REPRODUCE.log was tracked in 46b8b7f).
- [x] **R5-F10:** frozen artifacts untouched; pins re-verified (7/7 OK).
- [x] **R5-F11:** no production/Supabase/operational access; no SQL executed against any database; delivery = this independent branch + PR against `main`.
- [x] **R5-F12:** unresolved findings kept and extended (`UNRESOLVED_FINDINGS.md` — R4 items carried + R5-F1..F12 added); Independent Review Packet updated.
- [x] No secrets/tokens in the diff (tracked-file scans clean); PATs exposed in chat on 2026-12-24 remain subject to rotation by Owner.
- [x] ERRATA-R14/R15/R16 OPEN · ERRATA-R21 RETAINED · D1–D13 UNDECIDED · OAR-01..OAR-24 PENDING_OWNER · H1/T BLOCKED · PRODUCTION FORBIDDEN — unchanged.
- [x] **R7-F1:** all has_*_privilege PUBLIC call sites reviewed (19 quoted literals, exactly 'PUBLIC'; grantee=0 integer-only); binding static check `verify_public_spelling.py` (negative self-test exit=1); scope V4a–V4h, V5, V5q, V5m, V6a, V6b, V7, V8.
- [x] **R7-F2:** V9e rewritten — INHERIT + SET reachability; `reach_class` in {INHERIT_ONLY, SET_ONLY, COMBINED}; six object domains; NEG-OWN-7/8/9 added; incomplete ⇒ BLOCKED.
- [x] **R7-F3:** V4f rewritten (stored_acl vs builtin_default CONNECT/TEMP); V4d rewritten (builtin_default EXECUTE for `proacl IS NULL`); NULL-ACL ⇒ built-in acldefault() governs; pg_default_acl CREATE-time only; XR-DEF-1..8 + XR-OWN-1..3 (specification; not executed).
- [x] **R7-F4:** 49/49 parse on BOTH pinned parsers (pglast 6.17 → PG16.1; pglast 7.25 → PG17.7); no runtime PG16/PG17 validation performed or claimed; R5/R6-era pglast-v8.9=PG17 misclaim corrected (v8.9=PG18.6, supplementary only).
- [x] **R7-F5:** hashes recomputed (49/49, hardened verifier); fresh-clone frozen 7/7 on final tip; final-tip repro from f8e742e (35/35 byte-identical at 01e8ada; patch 26a95bdd…); stale HEAD/count refs swept; six docs synced; manifest rebuilt AFTER last content change (6/6 OK).
- [ ] Independent verdict on this PR (pending — not self-approved).

**Evidence directory:** `audit/evidence/PHASE_02_R5/` (this PR). Prior R4 evidence preserved at `audit/evidence/PHASE_02_R4/`.
