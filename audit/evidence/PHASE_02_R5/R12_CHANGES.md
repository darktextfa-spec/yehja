# R12_CHANGES — PHASE_02_R12 (2026-12-26) — INDEPENDENT-AUDIT DEFECT REPAIR (fix + evidence; NOT a gate PASS)

**Repository:** darktextfa-spec/yehja · **Branch:** `remediation/r4-phase02-evidence` · **PR:** #1 (open, unmerged, **MERGE NOT AUTHORIZED**) · **Base:** `bc4adbee1fbb1e5c78e2d59eeffbfe37e76de59e` (local == origin at start; after push, see final delivery report for the new tip).
**Mission:** "مأموریت اصلاح نهایی ممیزی PHASE_02 — R12" — fully repair the two defects found by the independent R5–R11 audit **with real query/fixture/test/doc/evidence changes** (docs-only not accepted). No PASS claim for H1/T; gates unchanged: **H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED · Independent Review PENDING · R11-F1 (CRITICAL) OPEN.**

---

## 1) Defect 1 — MIXED SET→INHERIT path was missing (C/M/V/LO queries)

**Root cause.** The membership recursions tracked only `via_inherit` (ALL edges `inherit_option`) and `via_set` (ALL edges `set_option`). A path with an all-SET prefix followed by an all-INHERIT suffix (e.g. user `--[SET TRUE, INHERIT FALSE]-->` middle `--[INHERIT TRUE, SET FALSE]-->` owner) produced `via_inherit = false` AND `via_set = false` at every node of the suffix, so the destination role silently vanished from V3/V9e/LO4/LO5/V10a–c results.

**Fix (query-level; PG16/17-only constructs untouched).** A third per-path flag was added everywhere the membership graph is expanded:

```
via_mixed(child) := COALESCE(m.inherit_option, true) AND (parent.via_set OR parent.via_mixed)
```

i.e. a non-empty all-SET prefix (all edges `set_option=true`) followed by a (possibly empty-only-if-all-SET) all-INHERIT suffix of ≥1 inherit-true edge; a fully-disabled edge (`inherit_option=false AND set_option=false`) poisons both prefixes and chains, hence no decomposable path exists from it (NEG controls ⇒ zero rows).

Per-path class precedence is **INHERIT_ONLY > SET_ONLY > MIXED**; per-role aggregates report `via_inherit` / `set_path_only` / **`via_mixed`** (V3, new column after `set_path_only`) and `has_inherit`/`has_set`/**`has_mixed`** (V9e, LO4).

| Query | R12 change |
|---|---|
| **V3** | membership CTE gains `via_mixed`; `usable := via_inherit OR via_set OR via_mixed OR admin_all`; new output column `via_mixed` (`bool_or(NOT via_inherit AND NOT via_set AND via_mixed)`) |
| **V9e** | membership CTE gains `via_mixed`; `reachable` gains `has_mixed`; `reach_class` ∈ {`INHERIT_ONLY`, `SET_ONLY`, `COMBINED`, **`MIXED`**}; domain `largeobject` now reachable for mixed paths (**requirement 3**) |
| **V10a / V10b / V10c** | reach set extended to `(via_set OR via_mixed)`; engine-effective predicates (`has_table_privilege`/`has_sequence_privilege`/`has_function_privilege`) already cover INHERIT-closure, so MIXED paths are detected via the switched pivot; rows require ≥1 relevant capability (**requirement 5**) |
| **LO3** | unchanged semantics (INHERIT-only) except full `aclexplode` grain (see defect 2) |
| **LO4** | **redesigned** on the three-flag model; `reach` := switch-domain roles (`via_set OR via_mixed`); ACLs exploded with **`grantor`/`is_grantable`** and per-role `reach_class` ∈ {`SET_ONLY`, `COMBINED`, `MIXED`}; the INHERIT-suffix roles' ACLs (e.g. acldefault owner rows of the pivot's INHERIT-ed owner role) are now reported (**requirement 4**) |
| **LO5** | `setreach` extended to `(via_set OR via_mixed)` (effective VIA_SET values); new closure-derived `is_grantable` column (see defect 2) (**requirement 5**) |

**Fixture proof (both engines, fresh clusters).** `r12_mix_login --[SET T, INH F]--> r12_mix_set --[INH T, SET F]--> r12_mix_owner` with LO `710009` owned by `r12_mix_owner`:
- before `SET ROLE`: `lo_put(710009)`/`lo_put(710010)` ⇒ ERROR permission denied (exit 1);
- after `SET ROLE r12_mix_set`: `lo_put/lo_get(710010)` ⇒ exit 0; `lo_put/lo_get(710009)` ⇒ exit 0 (**owner powers via mixed**);
- `r12_mix_login2` (first edge both-disabled) `SET ROLE` ⇒ ERROR; `r12_mix_setinh_f` (suffix both-disabled) ⇒ `lo_put` ERROR; queries emit **zero rows** for both (NEG-1/NEG-2) — no false positives (**requirement 6**);
- `V9e` reports `largeobject|lo:710009|MIXED`; `LO4` reports exactly the six owner/pivot ACE rows with `reach_class='MIXED'`; `V10a/b/c` report `public.r12_mix_t` (`t,t,t,f`), `public.r12_mix_s` (`t,t,t`), `public.r12_mix_f` (`0,f,t`);
- pure-INHERIT pivot shows `V9e … INHERIT_ONLY` and LO3 six rows (710009/710010/710013), `LO4 = 0` (switch-domain only).

**Requirement-1/2 mapping:** reachability algorithm detects SET-prefix + INHERIT-suffix (via_mixed), reported explicitly and never confused with pure SET or pure INHERIT (class precedence; separate V3 column; `reach_class='MIXED'` in V9e/LO4).

## 2) Defect 2 — GRANT OPTION (`is_grantable`) ignored in ACLs

**Root cause.** LO1–LO4 called `aclexplode(lomacl…)` selecting a subset of columns (never `grantor`/`is_grantable`); LO5 used `has_parameter_privilege`, which cannot observe the grant option at all; nothing assessed re-grant of `SET`/`ALTER SYSTEM` on `lo_compat_privileges` through the parameter ACL.

**Fix (query-level).**
- **LO1** — `grantor` + `is_grantable` added on stored-ACL and builtin-default branches (PUBLIC grantee=0 rows; full four-column grain).
- **LO2** — same columns added; superuser-bypass arm emits explicit NULLs for `grantor`/`is_grantable` (no ACL exists there).
- **LO3** — same columns added (INHERIT-reachable ACLs).
- **LO4** — same columns added, plus `reach_class` (defect 1).
- **LO5** — new column **`is_grantable`** on **every** row; re-grant ability of `SET` and `ALTER SYSTEM` on `lo_compat_privileges` reported **separately**:
  - `DIRECT_INHERIT`: effective via `has_parameter_privilege` (unchanged semantics) **plus** `is_grantable` computed as `bool_or` over `aclexplode(pg_parameter_acl …)` of the base role itself ∪ its pure-INHERIT closure;
  - `VIA_SET`: effective `bool_or` over the switch-reachable closure (all-SET ∪ MIXED) **plus** `is_grantable` from the same ACL snapshot restricted to that closure;
  - `public`: effective via `has_parameter_privilege('public', …)` **plus** `is_grantable` from the PUBLIC ACE of `pg_parameter_acl` (always `false` on PG16/17 — engine rejects `GRANT … TO PUBLIC WITH GRANT OPTION` with `grant options can only be granted to roles`; proven P10/public GO attempt ⇒ ERROR).
  SELECT/UPDATE grant options on Large Objects are likewise visible per stored ACE (LO2/LO3/LO4); PUBLIC-GO non-existence is verified, not assumed.

**Engine finding (PG16.16 & PG17.12, proven not assumed):** grant options held with `is_grantable=t` **flow through INHERIT memberships** (`r12_go_m` re-grants LO SELECT; `r12_go2_m` re-grants SET and ALTER SYSTEM) **and through a MIXED SET→INHERIT chain** (`r12_mix_login` → `SET ROLE r12_mix_set` → re-grant UPDATE on 710013; exit 0). Reporting only direct GO holders would under-report actual re-grant reachability; R12 therefore reports closure-derived `is_grantable`. `acldefault('L')` owner ACEs display `is_grantable=false` (the owner's implicit grant options are never marked — privileges doc), and LO2 direct rows show that honestly.

**Requirement mapping (defect 2):** (1) **LO1–LO4** report full per-ACE grain (`grantor`, `grantee`, `privilege_type`, `is_grantable`); **LO5** derives closure-level parameter grantability using `grantee`, `privilege_type`, and `is_grantable` from `pg_parameter_acl` (it does not emit a per-ACE `grantor` output); (2) SELECT and UPDATE GO reported separately on LOs (LO rows are per-privilege); (3) PUBLIC / direct / INHERIT / mixed-SET all covered (LO1/LO2/LO3/LO4; LO5 public/DIRECT/VIA_SET); (4) re-grant of SET and ALTER SYSTEM on the parameter ACL covered (LO5 + C4j snapshot `r12_go2=s*A*/postgres`); (5) whenever any row shows `is_grantable=true` it means the role **can** grant the effective privilege onward — and per the R12 mandate **no read-only PASS is claimed** (current holders: `r12_go2` SET/ALTER SYSTEM; `r12_go` and `r12_mix_owner` on their LOs); (6) proven on both engines with real engine-behavior tests, not doc claims.

## 3) Fixture & registration

- `audit/evidence/PHASE_02_R5/r12-fixture.sql` — roles `r12_mix_login`, `r12_mix_set`, `r12_mix_owner`, `r12_mix_login2` (disabled first edge), `r12_mix_setinh_f` (disabled suffix), Grant-option officers `r12_go`, `r12_go2`, `r12_go2_m`, `r12_go_m`, receivers `r12_plain2`/`r12_pub_go`; LO OIDs 710009..710014 (owner-default NULL ACL; PUBLIC controls; GO officers, none of which is public-or-engine-rejected); V10 coverage objects (`public.r12_mix_t`, `public.r12_mix_s`, `public.r12_mix_f()`, all granted to `r12_mix_owner`); parameter Grant-option fixture `GRANT SET/ALTER SYSTEM ON PARAMETER lo_compat_privileges TO r12_go2 WITH GRANT OPTION`.
- `r12-EXPECTED.txt` — expectations registered **before** the formal run; **AFTER a fully-disclosed engine probe window** (probe clusters discarded; formal run used fresh clusters) — **no blind pre-registration is claimed**. Full probe transcript P1–P25 summarized in the file. One probe error self-disclosed there (probe `lo_unlink(710009)` deleted the probe LO; clusters rebuilt; formal runner never unlinks).

## 4) Verification (real, fresh, socket-only, throwaway PG16.16 / PG17.12)

| Check | PG16.16 | PG17.12 |
|---|---|---|
| Runtime log `verification-runtime-r12-pg{16,17}.txt` — 64 mechanical asserts (spec queries as-written + M1–M10 + P-GO-1..6 + sanity) | **64/64 CASE-OK, 0 FAIL** | **64/64 CASE-OK, 0 FAIL** |
| `region` casing | single identical output except version banner | same |
| Parser re-check (pglast 6.17 / 7.25) of all 60 queries | **60/60 PASS** | **60/60 PASS** |
| Hash verifier (`verify_query_hashes.py`) | **60/60 MATCH**; 0 missing/duplicate/unexpected | same |
| `git diff bc4adbe..HEAD -- PHASE_01` | empty | — |
| `git diff bc4adbe..HEAD -- audit/evidence/PHASE_02_R4/frozen` | empty | — |
| R11 logs | **untouched** (historical) | — |

Ten queries changed of 60 (V3, V9e, V10a, V10b, V10c, LO1, LO2, LO3, LO4, LO5) — only through the declared R12 fixes; all other query bytes unchanged. `verification-query-hashes.txt`, `verification-query-syntax-pg16.txt`, `-pg17.txt` regenerated; **six-doc manifest rebuilt AFTER the last PHASE_02 edit** → sha256 `bcfbc14628206e0dcc3d2f441d0aaae2acff3d413f4b5c7371a1baf258d79988`, `sha256sum -c` **6/6 OK** (spec sha256 `c5cb1e93bed0ecfc6f5a93bc9539687c6fe6ecc78cf7346641969c7a99d842e5`).

## 5) Docs synced (no finding closed text-only)

`PHASE_02/T_INDEPENDENT_GATE_SPEC.md` (R12 note + binding-LO paragraph amendment + recorded hashes), `PHASE_02/SHA256SUMS-PHASE_02.txt` (rebuilt; 6/6), `PHASE_02/{BASELINE_VERIFICATION, CONTROLLED_T_EXECUTION_PLAN, N1_N145_READINESS_MATRIX, OWNER_DECISIONS_AND_RISK_REGISTER, PHASE_02_READINESS_REPORT}.md` (R12 pointer note), `audit/INDEPENDENT_REVIEW_PACKET.md` (R12 section), `audit/evidence/PHASE_02_R5/{UNRESOLVED_FINDINGS.md (E⁸), PR_CHECKLIST.md (R12 block), verification-manifest-check.txt, verification-query-hashes.txt, verification-query-syntax-pg16.txt/-pg17.txt, r12-EXPECTED.txt (registered), r12-fixture.sql, verification-runtime-r12-pg16.txt/-pg17.txt (fresh)}`, `R11_CHANGES.md` (R12 pointer). **R11-F1 (CRITICAL) remains OPEN**; the two R12 defects are likewise **not closed** — closure requires the independent verdict + Owner ruling.

## 6) Explicitly NOT done / NOT claimed

No PASS for H1 or T; no merge; PR #1 title/body unchanged (still the Owner-registered R4–R10.1 metadata — known inconsistency, do not change); no Drill/Restore/Production comparison; no Production/Staging/Supabase contact; no connection or SQL outside throwaway local clusters; no edits to `PHASE_01/`, frozen pins, or R11 logs; no expectation relaxed to fit output (run-1 CASE-FAIL disclosed in §7 — **not** silently discarded); no new credentials; token destroyed after use; **no gate-state change; no acceptance claimed**.

## 7) Disclosure — run-1 incident (honesty)

The first PG16 formal attempt exited with **63/64 CASE-OK and exactly one CASE-FAIL: `R12-V3-LOGIN`** — the verifier's expected constant for the `r12_mix_owner` row was transcribed with **17 pipe-fields** while the engine-as-written output (and the R12 design) yields **16** (the `via_mixed` column sits at position 10; `via_admin_ddl` and `src_is_superuser` are the terminal bools before `min_depth`/`paths_found`). The engine output was correct; the assertion string was wrong. Nothing was patched in place: the constant was corrected in the throwaway runner, **both engines were re-run from scratch in brand-new clusters**, and this file records the incident. The run-1 log was kept at `/tmp/r12-pg16-attempt1.txt` during the session; the canonical evidence file contains only the clean re-run. No R12 expectation in `r12-EXPECTED.txt` was wrong about engine semantics; the defect was in the driver's embedded string, found by the mechanical check itself — i.e. the assertion layer did its job and failed loudly instead of passing falsely.

## 8) What a reviewer should check

1. `git diff bc4adbee..<R12 tip> --stat` — exactly the R12 scope above; `PHASE_01/` and frozen evidence untouched.
2. Re-derive the 10 changed query hashes independently.
3. Re-build both throwaway clusters, load `r12-fixture.sql`, replay the M/P-GO probes and compare against `r12-EXPECTED.txt` §M/§P-GO + the logs.
4. Re-check the LO4 rows for `r12_mix_login` (must be six, all `reach_class='MIXED'`; `710013` rows carry `is_grantable=true`).
5. Confirm no `is_grantable=true` row is read as "read-only PASS" anywhere — none is.
