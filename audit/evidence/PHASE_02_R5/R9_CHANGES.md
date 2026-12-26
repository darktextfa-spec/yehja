# R9_CHANGES — Remediation R9: membership-reachability (V3/V9e) — 2026-12-25

**Cycle:** R9 (branch `remediation/r4-phase02-evidence`; PR #1) · **Trigger:** R8-F2 (OPEN, fail-closed) — independent audit after R8 showed the ownership-reachability engine violated binding test NEG-OWN-9.
**Scope:** query text of **V3** and **V9e** in `PHASE_02/T_INDEPENDENT_GATE_SPEC.md` §۰-ج (redacted identifier model unchanged), the evidence harness, and the fixture. **No other queries, no docs outside audit/ + the two spec query lines/notes touched.**
**Binding status (unchanged): H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.** No merge, no push in this delivery — push requires a separate explicit Owner instruction.

## 1) What was broken (R8-F2, restated)

V9e `reachable` grouped **all** rows of the recursive membership CTE — including paths whose only edges carry `inherit_option=false, set_option=false` — and labeled rows `SET_ONLY` by default. V3 emitted a row per role reachable through any path and counted fully-disabled paths in `paths_found`. Binding NEG-OWN-9 requires **zero rows**; the R8 fixture produced **13 false SET_ONLY rows** (V9e) and `paths_found=1` (V3) for a both-disabled edge.

## 2) The repair (executed diff — verbatim effect)

### V9e (`reachability` arm)
```diff
-reachable AS (SELECT m.base, m.roleid, bool_or(m.via_inherit) AS has_inherit, bool_or(m.via_set) AS has_set FROM membership m GROUP BY m.base, m.roleid)
+reachable AS (SELECT m.base, m.roleid, bool_or(m.via_inherit) AS has_inherit, bool_or(m.via_set) AS has_set FROM membership m WHERE m.via_inherit OR m.via_set GROUP BY m.base, m.roleid)
```
A path with `via_inherit=false AND via_set=false` can never yield a row; `COMBINED`/`INHERIT_ONLY`/`SET_ONLY` are only assigned to genuinely usable paths. Alternative paths to the same (base, roleid) are still OR-aggregated; multi-hop paths remain correct because `via_inherit`/`via_set` are AND-accumulated per edge.

### V3 (`usable` arm)
```diff
-... FROM pg_auth_members m JOIN membership p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)) SELECT base, r.rolname, ...
+... FROM pg_auth_members m JOIN membership p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)), usable AS (SELECT * FROM membership WHERE via_inherit OR via_set OR via_admin) SELECT base, r.rolname, ...
...
-FROM membership p JOIN pg_roles r ON r.oid = p.roleid ...
+FROM usable p JOIN pg_roles r ON r.oid = p.roleid ...
```
New CTE `usable AS (SELECT * FROM membership WHERE via_inherit OR via_set OR via_admin)` inserted between `membership` and the final projection; the final `SELECT` reads from `usable`, not `membership`. Roles with no usable path are **not emitted at all**; `count(*)` (`paths_found`) and `min(depth)` count **only usable paths** (a role with one valid and one disabled path reports `paths_found = 1`, not 2). **ADMIN-only paths are kept** per the pre-existing contract (`via_admin_option=true` rows remain reportable). No change to edge accumulation, cycle breaking, or the admin/role-attribute outputs.

Not a cosmetic filter: both engines now **omit** unreachable roles and **miscount no disabled paths**, across multi-hop and alternative-path topologies, not just one edge cases (see §4).

## 3) New spec SHA-256

- `T_INDEPENDENT_GATE_SPEC.md` → sha256 **`b78f06d21070fcb288f455fa19a1044007e559847b114843a0e5a22eb2be12de`**
- `SHA256SUMS-PHASE_02.txt` rebuilt after the last PHASE_02 change → sha256 **`94881b6e861f0f9e0ccf2c0f06f21123029082949b943e0321f19bf92780cc24`** (6/6 OK)
- Recorded V3 hash `f835671c…`, V9e hash `52ffdf68…` (see `verification-query-hashes.txt`; MATCH 49/49).

## 4) Fixture & runtime (PostgreSQL 16.16 / 17.12 — isolated local throwaway clusters; unix socket only; no network; no Production/Supabase/Staging)

`r9-fixture.sql` (committed) implements the **ten mandatory scenarios** with object ownership (`r9_a` owns schema + table + function + type + database `r9a_db`; `r9_c2` owns `r9fix.t_cyc`):

| # | scenario | fixture path | V9e observed (both PG) | V3 observed (both PG) |
|---|---|---|---|---|
| 1 | INHERIT=t SET=f | `r9_inh → r9_a` | INHERIT_ONLY (8 rows) | via_inherit=t, paths=1, depth=1 |
| 2 | INHERIT=f SET=t | `r9_set → r9_a` | SET_ONLY (8) | set_path_only=t, paths=1 |
| 3 | INHERIT=t SET=t | `r9_both → r9_a` | COMBINED (8) | via_inherit=t, paths=1 |
| 4 | INHERIT=f SET=f (**NEG-OWN-9**) | `r9_none → r9_a` | **0 rows** | **0 rows** |
| 5 | multi-hop SET-only | `r9_s1 → r9_s2 → r9_a` | SET_ONLY (8) | depth=2 for r9_a, paths=1 + intermediate row r9_s2 |
| 6 | multi-hop INHERIT-only | `r9_i1 → r9_i2 → r9_a` | INHERIT_ONLY (8) | depth=2 for r9_a, paths=1 + intermediate row r9_i2 |
| 7 | alternative paths, distinct capabilities | `r9_alt -(SET)-> r9_a` and `r9_alt -(INHERIT)-> r9_b -(INHERIT)-> r9_a` | COMBINED (8) | r9_a: via_inherit=t, set_path_only=t, **paths_found=2** |
| 8 | ADMIN-only | `r9_adm → r9_a (admin=t)` | **0 rows** | row kept per contract: via_admin_option=t, inherit=f, set_path_only=f |
| 9 | no membership | `r9_nopath` | 0 rows | 0 rows |
| 10 | membership cycle | `r9_c1 → r9_c2` (+ t_cyc owned) | COMBINED (3) for `r9fix.t_cyc` | r9_c2 via_inherit=t |

**Scenario 10 note (verified at runtime):** PostgreSQL **rejects cyclic grants** (`ERROR: role "r9_c1" is a member of role "r9_c2"`), so a true membership cycle cannot exist; the `WHERE NOT m.roleid = ANY (p.path)` cycle-breaking clause is retained in both queries as defense-in-depth but is not exercisable against a real cycle on PG. Evidence captured the rejection (`[exit=1]`, expected).

**Mechanical assertions (as-written queries wrapped; see evidence):**
- `v9e_rows_r9_none = 0` (both PG) — **NEG-OWN-9 PASS (V9e)**
- `v3_rows_r9_none = 0` (both PG) — **NEG-OWN-9 PASS (V3)**
- CRITICAL-01 probes: 7× `'PUBLIC'` ERROR `role "PUBLIC" does not exist`; 7× `'public'` OK
- R8 regression defect demonstration preserved unchanged (13 FALSE SET_ONLY rows are **gone**; now 0).

PG16 vs PG17 evidence: byte-identical modulo `pg16`/`pg17`/`16.16`/`17.12`/port tokens (verified by normalization diff in this session).

## 5) Verification re-executed (exit 0)

| # | Check | Result |
|---|---|---|
| 1 | `sha256sum -c PHASE_02/SHA256SUMS-PHASE_02.txt` | 6/6 OK (`verification-manifest-check.txt`) |
| 2 | `verify_query_hashes.py` | 49/49 MATCH, exit=0 (`verification-query-hashes.txt`) |
| 3 | `verify_query_syntax.py` — pglast 6.17 (PG16.1) / 7.25 (PG17.7) / 8.9 (PG18.6, supplementary) | 49/49, 0 failures each, exit=0 (`verification-query-syntax-pg16.txt`, `-pg17.txt`, `-pg18(supplement).txt` → `verification-query-syntax.txt`) |
| 4 | `forbidden-construct-scan` (re-run at R9) | 0 hits; 19 `'public'` literals; exit=0 (`forbidden-construct-scan.txt`) |
| 5 | `verify_dependency_order.py` | PASS, unchanged (`verification-dependency-order.txt`) |
| 6 | fresh-cluster runtime, both PG versions, from-scratch initdb | captured (`verification-runtime-pg16.txt` / `-pg17.txt`) |
| 7 | Phase 01 / frozen artifacts | **untouched** (`git diff --stat f8e742e..<R9 commit> -- PHASE_01` = empty; frozen pins re-verified 7/7 on a fresh clone at the R9 tip) |

## 6) Files changed by R9

- `PHASE_02/T_INDEPENDENT_GATE_SPEC.md` — V3/V9e query text; R9 note; V3/V9e recorded hashes; caption updates; sha256 `b78f06d21070fcb288f455fa19a1044007e559847b114843a0e5a22eb2be12de`
- `PHASE_02/SHA256SUMS-PHASE_02.txt` — rebuilt (`94881b6e…`; 6/6 OK)
- `audit/evidence/PHASE_02_R5/r9-fixture.sql` — new fixture (ten scenarios)
- `audit/evidence/PHASE_02_R5/verification-runtime-pg16.txt`, `-pg17.txt` — regenerated from scratch (fresh clusters)
- `audit/evidence/PHASE_02_R5/R9_CHANGES.md` — this file
- `audit/evidence/PHASE_02_R5/R8_CHANGES.md` — pointer note prepended (R8-F2 → repaired in R9)
- `audit/evidence/PHASE_02_R5/UNRESOLVED_FINDINGS.md` — R8-F2 disposition → FIXED (pending independent verdict)
- `audit/evidence/PHASE_02_R5/PR_CHECKLIST.md` — R9 block
- `audit/evidence/PHASE_02_R5/verification-manifest-check.txt`, `forbidden-construct-scan.txt`, `verification-dependency-order.txt`, `verification-query-hashes.txt`, `verification-query-syntax*.txt` — re-run/regenerated
- `audit/INDEPENDENT_REVIEW_PACKET.md` — §4-ter + §5/§6/§9/§10 synced (see packet) via the dedicated evidence-sync commit

## 7) Limitations & binding status (unchanged)

- Fixture evidence calibrates the engine under test; it is **not** a Production gate PASS, and no gate/drill/restore was run. No claim extends beyond the fixture.
- **V5m remains `NOT_APPLICABLE: server_major=16` on PG16**; PG17-only `MAINTAIN` semantics untouched (not retested at R9; R8 evidence stands).
- N1–N145 unchanged; D1–D13 UNDECIDED; OARs PENDING_OWNER; ERRATA-R14/R15/R16 OPEN.
- **R8-F2 (this finding): FIXED at query level; closure still requires the independent verdict and an Owner ruling.** Dependent findings (V10a/b/c unsoundness pre-R9) resolve transitively once the verdict accepts R9.
- **H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED. Nothing pushed in this delivery.**
