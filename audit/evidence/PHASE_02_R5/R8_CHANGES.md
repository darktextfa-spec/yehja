> **R9 (2026-12-25): finding R8-F2 is now REPAIRED at query level** — see `R9_CHANGES.md`. The repair (V9e `reachable ... WHERE m.via_inherit OR m.via_set`; V3 new `usable` CTE) was applied, re-verified on fresh isolated local clusters (PG16.16/PG17.12), and NEG-OWN-9 now passes mechanically in both engines. This file's R8 content is kept for history; the runtime evidence files `verification-runtime-pg16.txt` / `-pg17.txt` have been **regenerated** (superseding the R8-era contents).

# R8_CHANGES — fourth-round correction (CRITICAL-01/CRITICAL-02 from independent-audit REJECT of R7) (2026-12-25)

Independent audit at HEAD `e7f38b86b6e068ddf5c0fe211444d1196318ffd4` **REJECTED** R7 (CRITICAL-01: wrong PUBLIC pseudo-role spelling; CRITICAL-02: no runtime proof). This document records the R8 correction. The branch remains `remediation/r4-phase02-evidence`; **no merge; H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.** N1–N145 unchanged (146 rows; 133/5/8). D1–D13 UNDECIDED.

## CRITICAL-01 — pseudo-role spelling correction (documentation + verifier)

**Defect (R7-F1, now REJECTED):** R7 declared `'PUBLIC'` the "correct" spelling and made a static check enforce it. PostgreSQL does **not** recognize a role named `PUBLIC`:

- Official PostgreSQL 16 documentation, §9.26.2 Access Privilege Inquiry Functions ("System Information Functions and Operators", Table 9.68 intro): *"…or if the name is given as `public` then the privileges of the PUBLIC pseudo-role are checked."* (same wording in PG19 docs; `pg_has_role` explicitly disallows `public`).
- Reference implementation (PostgreSQL 16 source, `src/backend/utils/adt/acl.c`): `get_role_oid_or_public()` returns `ACL_ID_PUBLIC` only for `strcmp(rolname, "public") == 0` — case-sensitive; any other spelling looks up a role named e.g. `PUBLIC`, which does not exist ⇒ runtime error `role "PUBLIC" does not exist`.
- Confirmed at runtime on throwaway local clusters (see CRITICAL-02): `'PUBLIC'` fails with **`ERROR: role "PUBLIC" does not exist`** for all seven function/table/column/schema/database/sequence/type families; `'public'` works.

**Fix applied in this PR:**
1. All **19** `has_*_privilege('PUBLIC', …)` call sites → `'public'` (V4d×1, V5×4, V5m×1, V5q×4, V6a×1, V6b×2, V7×3, V8×1, C4d×1) plus the inline example in XR-DEF-3 (`has_function_privilege('public', …)`).
2. `verify_public_spelling.py` **inverted** (binding): `'public'` ⇒ PASS; `'PUBLIC'` and every other case variant ⇒ FAIL; bare-word `public` pseudo-role argument (unquoted identifier) ⇒ FAIL; `grantee = 0` integer-only with `aclexplode` retained. The verifier's bare-word exemption bug (which previously silenced flagging on lines also containing `'public'`) was fixed and negative-tested.
3. Real positive AND negative verifier runs recorded in `verification-public-spelling.txt` (positive exit=0; `PUBLIC`/`Public`/`PUBlic`/`puBlic`/`PUB1IC` variants exit=1; bare-word exit=1).
4. All 49 query hashes recomputed (`verify_query_hashes.py` — 49/49 MATCH, hardened verifier, integrity OK); `verification-query-hashes.txt` regenerated; 9 query bodies changed (V4d,V5,V5m,V5q,V6a,V6b,V7,V8,C4d).
5. Six PHASE_02 docs synced (R8 notes); `SHA256SUMS-PHASE_02.txt` rebuilt **after** the last PHASE_02 content change (6/6 OK, byte-wise filename order, manifest sha256 `656a5c10c5f128fa0c853850aa9c5d12d1f989385e360842cfa17f8ce4a5854f`; T_INDEPENDENT_GATE_SPEC.md now `e9027e64c27d5f2893400aa485e75bcbaee63d2c7d6b5c30334c34df7352e635`; the other five unchanged).
6. Dual-parser evidence re-run after the query-text change: **49/49 PASS** on pglast 6.17 (libpg_query PostgreSQL 16.1 grammar) and pglast 7.25 (PostgreSQL 17.7 grammar) — `verification-query-syntax-pg16.txt` / `-pg17.txt`; supplementary pglast 8.9 (PG18.6 grammar, out-of-scope) re-run in `verification-query-syntax.txt`. PG16 `V5m=NOT_APPLICABLE: server_major=16` binding unchanged.

## CRITICAL-02 — real behavior test in a fully LOCAL isolated environment

Runtime was previously declared unavailable. R8 obtains **official PostgreSQL binaries for Linux amd64** (zonkyio embedded-postgres-binaries artifacts from Maven Central, versions **16.16.0** and **17.12.0**; tarballs integrity-checked by transport, extracted under /tmp) and boots **two throwaway clusters** with `listen_addresses=''` (unix socket only, no TCP, no network, in /tmp). The committed fixture `r8-fixture.sql` creates roles/objects inside those throwaway clusters only. **Nothing was executed against Production, Supabase, Staging, or any shared/external database. No operational SQL. No runtime claim survives without the actual evidence files.**

Real, recorded results (`verification-runtime-pg16.txt` and `verification-runtime-pg17.txt`; byte-identical apart from version banners; driver commands echoed; exit codes captured; psql ON_ERROR_STOP=1):

- `'PUBLIC'` probes: **7/7 fail** with `ERROR: role "PUBLIC" does not exist` (function/table/column/schema/database/sequence/type). This proves the R7 texts would have errored at runtime, not merely "not matched".
- `'public'` probes: **7/7 succeed** with correct boolean results.
- **V4d (as written) executed successfully:** NULL-proacl function ⇒ `builtin_default` EXECUTE row; explicitly granted EXECUTE ⇒ `stored_acl` row; revoked EXECUTE ⇒ **no row** (XR-DEF-3/XR-DEF-4 semantics verified on both servers).
- **V4f (as written) executed successfully:** NULL-datacl database ⇒ two `builtin_default` rows (CONNECT, TEMPORARY); stored-equivalent database ⇒ `stored_acl` rows; `template0/template1/postgres` shapes as expected; XR-DEF-1/2/8 semantics verified (`acldefault('d', datdba)` = {CONNECT, TEMPORARY}; `acldefault('f', proowner)` = {EXECUTE}; `acldefault('r'/'s'/'n', …)` = ∅).
- **V6b executed successfully** on the fixture database.
- **Default ACLs / built-ins verified:** fresh user schema `r8fix` grants PUBLIC **nothing** (usage=f/create=f; pg_catalog usage=t); sequence default owner-only (f/f/f) → after `GRANT USAGE, SELECT, UPDATE TO PUBLIC` ⇒ t/t/t; table `t_r8` default no PUBLIC DML → after GRANT INSERT ⇒ pub_ins=t/sel=f/trunc=f; type `ty_r8` built-in USAGE (typacl NULL) ⇒ t → after REVOKE ⇒ f → GRANT restores t; `pg_default_acl` `FOR ROLE r8_owner GRANT SELECT ON TABLES TO PUBLIC` ⇒ new table `t_def` public SELECT=t while earlier-created `t_r8` stays f — **pg_default_acl is CREATE-time-only**, stored defaults never apply retroactively (V4g semantics verified).
- **V9e (as written in the spec) executed successfully but is NOT conformant with the spec's own NEG-OWN-9 expectation** — see finding **R8-F2** below. Reach classes reproduced exactly as designed for enabled edges: `r8_comb` → COMBINED (13 objects), `r8_inh` → INHERIT_ONLY (13/13), `r8_set` → SET_ONLY (13/13), `r8_deep` (nested SET-only chain r8_deep→r8_mid→r8_owner) → SET_ONLY (13/13). Ownership rows detected for relations (incl. sequence), schemas, functions, types (built-in composite types included, as designed). Zero rows for superuser base with no owned objects ✓.
- **V3 (as written) executed:** r8_inh ⇒ via_inherit=t / set_path_only=f; r8_set ⇒ via_inherit=f / set_path_only=t; r8_comb ⇒ via_inherit=t.

### Finding R8-F2 (NEW, OPEN — fail-closed, engine non-conformance)

**V9e (and V3's membership scan) include membership edges with `inherit_option=false AND set_option=false`**; such an edge enables nothing, yet the engine emits ownership rows for the target role. Observed on the fixture role `r8_none` (granted `r8_owner` WITH INHERIT FALSE, SET FALSE): V9e returns the same 13 rows as enabled paths, tagged **SET_ONLY** (the `ELSE` arm of the `reach_class` CASE), where the spec's binding negative test **NEG-OWN-9** demands **no rows**, and V3 counts the path (`paths_found=1`) where the spec demands the role is not reported as SET/INHERIT-reachable. **The engine over-reports ⇒ fail-closed reading required: any consumer must not treat these rows as usable SET/INHERIT reachability; V10a/V10b/V10c derived from a fixed edge would be unsound.**
Minimal correct repair (NOT applied in R8 — out of the R8-mandated scope; requires auditor/Owner decision and fresh hash/parse evidence): filter unreachable collapses, e.g. V9e `reachable AS (… ) WHERE m.has_inherit OR m.has_set`, and V3 final `HAVING bool_or(p.via_inherit) OR bool_or(p.via_set) OR bool_or(p.via_admin)` (admin-only path remains reported as `via_admin_option=true`, per binding). Any such change re-opens: spec text ×2 (V3, V9e), query hashes, syntax re-check both grammars, fresh runtime fixture, manifest rebuild.

## Other notes

- The runtime evidence files (`verification-runtime-pg16.txt`, `-pg17.txt`) are byte-identical modulo version banners; both clusters were re-created from scratch for the final runs; socket-only; stopped after evidence capture (cluster data under /tmp, ephemeral).
- `r8-fixture.sql` (creation) is committed for reproducibility; reset is the runner's shell responsibility (guarded `DROP OWNED`, else fresh cluster); never point it at a non-throwaway database.
- **V5m runtime remains NOT EXECUTED on PG16** by design (`V5m=NOT_APPLICABLE: server_major=16`); PG17 runtime for V5m specifically was also not separately asserted (MAINTAIN path compiles/parses on both grammars; runtime MAINTAIN check available on request in Drill).
- R8-F1 (verifier bare-word exemption bug) fixed and negative-tested (bare `public` argument now fails the check; previously silenced on lines also containing `'public'`).
- **PATs**: all previously exposed tokens (2026-12-24 pair; 2026-12-25 push token) remain compromised; rotation is an Owner action; none are printed or stored (`grep -c github_pat .git/config` verified 0).

## Still open / not done (unchanged binding)

- Independent re-verdict for PR #1 (R5+R6+R7+R8); Owner ruling on merge; OAR-01/15/18/20/21/22/23/24; D1–D13; ERRATA-R14/R15/R16; ERRATA-R21 RETAINED; R8-F2 (new); R7-F1 (corrected, awaiting re-verdict).
- **Push of R8: NOT done — Owner's explicit instruction required.** No force-push; no merge; PR #1 remains open.
- **H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.**
