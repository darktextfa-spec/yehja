# R5_CHANGES — file-by-file delta vs R4 tip `f8e742e` (2026-12-24)

> **Supersession note (R6):** R5 was initially committed on branch `remediation/r5-phase02-evidence` (65c7b83/a62d808) and **cherry-picked onto the PR #1 branch** `remediation/r4-phase02-evidence` as `f8523f4`/`ddf3475`; R6 then added `46b8b7f`/`901e164`/`a11cee3`. Current HEAD: `a11cee353939e3bf30e7d20b6bd2540b6e27dc6e` — 5 commits ahead of origin; NOT pushed. Delivered query set = **49** (see R6_CHANGES.md for the R6 delta).

Documentation-only remediation; no functional/Gate/Backup/Restore logic was executed or changed. Line references are approximate (see `git diff main...HEAD`).

| File | Change |
|---|---|
| `PHASE_02/T_INDEPENDENT_GATE_SPEC.md` | Title + new **R5 revision block**; §۰-ج rewritten: PG16/17-only binding note; Group A (RQ + V1..V10c) incl. rewritten **V3** (unbounded recursive membership w/ path-cycle break, `via_inherit`/`set_path_only`/`via_admin_option`), rewritten **V4a–V4g** (catalogs + `aclexplode` grantee=0; V4b = `pg_class relkind='S'`), **V5** r/p/v/m/f current_user+PUBLIC, **V6a/b** DDL, **V7** sequences, **V8** SECDEF/proconfig, **V9a–d** ownership; Group B → **C1a..C1l, C2a, C2b, C3a, C4a..C4h** incl. RLS (C1g), pg_policy (C1h), triggers (C1i), constraints (C1j), indexes (C1k), view defs (C1l), SECDEF/proconfig (C4d), membership graph (C4g), partition bounds (C4h); identifier-placeholder contract (⟦TBL⟧/⟦COL⟧ + allowlist + identifier quoting); deterministic SHA-256 chunk comparison (no MD5); parameter/scope/timeout/cap/hash/failure tables extended; SHA-256 blocks recomputed (49/49). §۰-ز rewritten: acyclic generation order (M0→M1→gate_report→op→rev→owner→M2→gate_report.append→P9 AGGREGATE), exact scopes/exceptions per manifest, explicitly forbidden edges, name retention noted. |
| `PHASE_02/CONTROLLED_T_EXECUTION_PLAN.md` | Query ranges updated (49; RQ+V1..V10c; C1a..C4h; PG16/17); new **R5 note** after the R3 note (items 1–8 of the R5 remediation). |
| `PHASE_02/PHASE_02_READINESS_REPORT.md` | Title/status lines note R5 coordination; §1 checklist ranges updated; §59 access-model ranges updated; §141 verdict rationale ranges updated; OAR-15/OAR-24 rows updated; R5 coordination note appended. |
| `PHASE_02/N1_N145_READINESS_MATRIX.md` | §12 access-model query ranges updated + unbounded membership/admin_option wording; **N1–N145 rows unchanged (146 rows; 133/5/8)**; R5 coordination note appended. |
| `PHASE_02/OWNER_DECISIONS_AND_RISK_REGISTER.md` | Role-identification line (RQ+V1..V10c; PG16/17; unbounded membership w/ admin_option); R5 coordination note appended. |
| `PHASE_02/BASELINE_VERIFICATION.md` | R5 coordination note appended (no baseline re-verification performed nor claimed). |
| `PHASE_02/SHA256SUMS-PHASE_02.txt` | Rebuilt after last doc change (byte-wise sorted by filename); verify → 6/6 OK. |
| `audit/evidence/PHASE_02_R5/verify_query_hashes.py` | New: recompute + match for the 49-query set (49/49 MATCH; hardened in R6 to detect missing/duplicate/unexpected IDs). |
| `audit/evidence/PHASE_02_R5/verify_query_syntax.py` | New: libpg_query (pglast 8.9) parse of all 49 queries with runner-style normalization (string-literal-aware scanner); 49/49 PASS. |
| `audit/evidence/PHASE_02_R5/verify_dependency_order.py` | New: DAG/topological-order proof of §۰-ز (12 nodes, 21 edges; exit 0). |
| `audit/evidence/PHASE_02_R5/verification-*.txt`, `forbidden-construct-scan.txt`, `frozen-artifacts.txt` | Raw captured outputs of the above + MD5/string_agg scan + manifest rebuild check + frozen-pin re-verification (7/7 OK). |
| `audit/evidence/PHASE_02_R5/UNRESOLVED_FINDINGS.md` | R4 register carried (items 1–15) + R5-F1..R5-F12 disposition table; nothing deleted. |
| `audit/evidence/PHASE_02_R5/PR_CHECKLIST.md` | R5 checklist (see PR body). |
| `audit/INDEPENDENT_REVIEW_PACKET.md` | Updated at packet commit (records this PR, branch, base/head SHAs, executed tests). |

**Not changed:** all R4 commits and fixes (history additive only); frozen Phase 01 artifacts; `audit/evidence/PHASE_02_R4/**`; N1–N145 matrix content; any decision (D1–D13, OAR-*, ERRATA) — all remain PENDING_OWNER/OPEN/UNDECIDED.
