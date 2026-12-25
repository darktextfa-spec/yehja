# INDEPENDENT_REVIEW_PACKET — PHASE_02 Remediation R5/R6

**Repository:** `darktextfa-spec/yehja`
**Branch:** `remediation/r4-phase02-evidence` (dedicated per-cycle branch; never `main`) · **Pull Request:** #1 — https://github.com/darktextfa-spec/yehja/pull/1 (open; do not merge)
**Base branch:** `main` · **Base commit SHA:** `3bd97e17395e06d895510473529a39b747294364`
**Audited HEAD (R4 delivery tip):** `f8e742e726a5dc753c2f8052eca79315072e4cde`
**Evidence-sync commit (R4/R6 evidence + docs):** `dc81b7f5861c7703c7bfef04f284e2f0ec78e430` — `f8e742e…dc81b7f` = **29 files, +1705/−90**This packet landed as the immediately following tip commit and contains no PHASE_02 content. **PUSHED TO ORIGIN on 2026-12-25 (UTC) by explicit Owner instruction** — PR #1 updated accordingly. Exact tip: `git rev-parse HEAD`.
**Commit chain `f8e742e…a11cee35…dc81b7f`:** `f8523f4e…` (R5 payload, cherry-picked from superseded `65c7b83`/`a62d808` onto this branch) → `ddf34750…` (R5 raw evidence as tracked `.txt`) → `46b8b7f6…` (frozen REPRODUCE.log tracked — gitignore had hidden it) → `901e164d…` (R6: second-round audit items 1–6 applied to spec + all six docs) → `a11cee35…` (R6: string_agg removed from V10a/b/c query texts; hashes recomputed; manifest rebuilt) → `dc81b7f5…` (R4 evidence tracked as .txt; findings/checklist/changelog synced to R6 reality)
**Changed vs audited f8e742e:** 30 files, +1785/−162 at tip (`git diff --stat f8e742e..HEAD`)
**Date (UTC):** 2026-12-24 · **Type:** documentation-remediation delivery · **Cycles:** R5 → R6 (second-round independent-audit remediation)
**Binding status:** **H1 = BLOCKED · T = BLOCKED · PRODUCTION FORBIDDEN · MERGE = NOT AUTHORIZED.** Nothing in this PR authorizes operational action.
**Self-acceptance:** None. Final technical acceptance = independent auditor. Final operational authorization = Owner.
**Push status: EXECUTED 2026-12-25 (UTC) on explicit Owner instruction** (`git push origin remediation/r4-phase02-evidence`; 8 commits incl. this status commit). Token used once, not stored in repo/config. **Rotation of this token is required — Owner action.** MERGE remains NOT AUTHORIZED.

---

## ۱) Roadmap position

- Phase 01 (plan `v5.21`, Candidate (13), Frozen Regions) — **complete and frozen**. No accepted artifact was touched; Phase 01 is out of scope for this remediation.
- Phase 02 (Controlled T readiness & gate preparation) — **documentation only, awaiting independent re-review**. H1/T remain BLOCKED; Production is FORBIDDEN.

## ۲) Current gate statuses (unchanged by this PR)

| Gate | Status |
|---|---|
| P0 → G7, P8, P9 | not executed; PENDING_OWNER; several BLOCKED_BY_OWNER_DECISION |
| H1 | BLOCKED |
| T | BLOCKED |
| Production | FORBIDDEN (zero probes; zero connections; no SQL/migrations/backup/restore) |
| ERRATA-R14 / R15 / R16 | OPEN |
| ERRATA-R21 | DECIDED — RETAINED |
| D1–D13 | UNDECIDED (agent selects none) |
| OARs | PENDING_OWNER (OAR-01/15/18/20/21/22/23 required before any gate; OAR-24 only for Prod comparisons) |
| Manifest integrity of delivered docs | 6/6 verified byte-wise (rebuilt AFTER last content change) |

## ۳) Changed files (f8e742e → a11cee3)

- `PHASE_02/BASELINE_VERIFICATION.md` — +R5/R6 coordination notes; sha256 `6c1a696a…`
- `PHASE_02/CONTROLLED_T_EXECUTION_PLAN.md` — ranges + R5/R6 notes; sha256 `daa8c717…`
- `PHASE_02/N1_N145_READINESS_MATRIX.md` — ranges + R5/R6 notes; **rows unchanged (146; 133/5/8)**; sha256 `90eca71c…`
- `PHASE_02/OWNER_DECISIONS_AND_RISK_REGISTER.md` — role-identification line + notes; sha256 `42c1dbb4…`
- `PHASE_02/PHASE_02_READINESS_REPORT.md` — ranges + notes; sha256 `88e6d846…`
- `PHASE_02/T_INDEPENDENT_GATE_SPEC.md` — the substance of R5+R6 (see §۴); sha256 `80b0bfaa…`
- `PHASE_02/SHA256SUMS-PHASE_02.txt` — rebuilt after the last PHASE_02 content change (commit a11cee3); sha256 `375dab59…`; 6 unique entries, byte-wise sorted; `sha256sum -c` → 6/6 OK
- `audit/evidence/PHASE_02_R4/frozen/REPRODUCE.log` — **tracked in this PR** (was gitignored by `*.log` — R4 defect found by the independent audit); pin `5ab29d23…` OK
- `audit/evidence/PHASE_02_R4/verification-*.txt` + `frozen-artifacts.txt` (renamed from gitignored `.log`; historical provenance banner added) — verbatim R4-era evidence, kept for traceability
- `audit/evidence/PHASE_02_R5/*` — hardened verifier (`verify_query_hashes.py` detects MISSING/DUPLICATE/UNEXPECTED IDs), `pre-r3-baseline.txt`, raw captured outputs, this PR's checklist/findings/changelog
- `audit/evidence/PHASE_02_R5/verification-diff-repro.txt` — f8e742e→a11cee3 diff `5f532e01…` applies cleanly (`patch -p1`); **21/21 changed files byte-identical to the committed a11cee3 tree** (the R6 content baseline). The later dc81b7f commit only renames/adds audit evidence and syncs prose; regenerate with the same method for the final tip if an auditor wants a tip-level repro.

## ۴) What R5/R6 changed in the spec (summary; see commit messages + R6_CHANGES section for detail)

- **V3** — recursive membership, no depth ceiling, path cycle-breaking; per-edge `inherit_option`/`set_option`/`admin_option` tracked; `via_inherit` / `set_path_only` / `via_admin_option`; incomplete ⇒ BLOCKED. **R6:** acceptance criteria/coverage prose now match the unbounded design (no stale truncation language).
- **V4a–V4g → +V4h (R6)** — catalog-based (`pg_class`/`pg_namespace`/`pg_attribute`/`pg_proc`/`pg_type`/`pg_database`/`pg_default_acl`) with `aclexplode(... grantee = 0)` for PUBLIC — V4a relacl relations, V4b sequences (`relkind='S'`), V4c direct DML, V4d functions EXECUTE+SECDEF, V4e/V4f schema/database PUBLIC ACL, V4g default-ACL PUBLIC, **V4h column PUBLIC ACL (`attacl`)**. NULL-ACL/default-ACL behavior binding; ambiguity ⇒ BLOCKED. Forbidden non-catalog views (`role_table_grants` et al.) appear nowhere in query texts.
- **V5 → +V5m/V5q (R6)** — effective DML on `r/p/v/m/f` for `current_user` and `PUBLIC`; **V5m** adds `MAINTAIN` (PG17 only; PG16 ⇒ explicit `NOT_APPLICABLE` marker; unknown version ⇒ BLOCKED); **V5q** effective column-level INSERT/UPDATE for current_user and PUBLIC (any row ⇒ BLOCKED). **V6a/V6b** effective DDL; **V7** sequences USAGE/SELECT/UPDATE; **V8** functions EXECUTE/SECDEF/proconfig.
- **V9a–V9d** — ownership now evaluated for **both `session_user` and `current_user`** (`as_role` tag). **V9e (R6)** — ownership of relation/schema/database/function/type/extension by every **SET-reachable** role; any row ⇒ not-read-only-under-switching ⇒ BLOCKED absent Owner registration. **NEG-OWN-1..6** negative-test specification added (Drill fixtures only; not executed).
- **V10a/V10b/V10c (R6)** — effective privileges for every SET-reachable role: relations (INSERT/UPDATE/DELETE/TRUNCATE), sequences (USAGE/SELECT/UPDATE), functions (EXECUTE; `any_secdef_exec`). No blocking under switching without Owner registration.
- **C2a/C2b/C3a** — identifiers split into `⟦SCH:schema⟧` + `⟦TBL:table⟧` (allowlisted `^[a-z_][a-z0-9_]{0,62}$`) and `⟦COL:pk⟧`; identifier quoting (double-quote; `""` doubling); values remain psql literals (`:'lo'`); **MD5 and `string_agg(::text)` gone** (R6 removed the last string_agg from V10 texts); deterministic SHA-256 chunk comparison of LF-normalized `row_to_json(t)::text`; same server major (16/17) else DEFER.
- **Binding version matrix (R6)**: PostgreSQL 16.x/17.x only; outside/unknown ⇒ Group A invalid ⇒ BLOCKED; Drill↔Prod server majors must match.
- **Coverage rules (R6)**: output caps ≤50,000 rows for V5q/V9e/V10* (abort ⇒ BLOCKED); `via_admin_option` unreviewed ⇒ BLOCKED; every unsupported/ambiguous case ⇒ BLOCKED, never PASS.
- **§۰-ز manifest order (R5)**: acyclic M0 → M1 → gate_report → operator→reviewer→owner attestations → M2 → append; P9 AGGREGATE only after both gates; forbidden edges enumerated; `verify_dependency_order.py` exit=0.
- **Group A = 27 queries (RQ + V1..V10c); Group B = 22 queries (C1a..C1l, C2a/b, C3a, C4a..C4h); 49 total.** Every query hash verified: **49/49 MATCH** (hardened `verify_query_hashes.py`).

## ۵) Types of verification actually performed (all offline)

| # | Method | Result |
|---|---|---|
| 1 | `sha256sum -c PHASE_02/SHA256SUMS-PHASE_02.txt` | 6× OK, exit=0 (`verification-manifest-check.txt`) |
| 2 | `verify_query_hashes.py` on the spec | `code blocks 49 = recorded 49 = expected 49; MATCH 49/49; integrity OK`, exit=0 (`verification-query-hashes.txt`) |
| 3 | `verify_query_syntax.py` (pglast/libpg_query v8.9, PG17 grammar) | 49/49 parsed, 0 failures (`verification-query-syntax.txt`) |
| 4 | `verify_dependency_order.py` (§۰-ز DAG) | 12 nodes/21 edges acyclic; exit=0 (`verification-dependency-order.txt`) |
| 5 | forbidden-construct scan | no md5/string_agg/role_*_grants in query lines (`forbidden-construct-scan.txt`) |
| 6 | frozen pins — worktree **and fresh `git clone` of this branch** | **7/7 OK** (`frozen-artifacts.txt`) |
| 7 | pre-R3 baseline identity (reverse-apply committed R3 diff) | composite `8412203e478cac00d3ef6dd29bce5d6b1925ba800bf656b9304be0c2271bdca4`; 6/6 byte-identical (`pre-r3-baseline.txt`) |
| 8 | diff reproduction f8e742e→a11cee3 (`patch -p1` on pristine `git archive f8e742e`) | clean; **21/21 files byte-identical to HEAD** (`verification-diff-repro.txt`) |

**No database was connected. No SQL was executed. No gate/drill/restore/comparison was run. No fabricated outputs exist.**

## ۶) Unresolved findings

See `audit/evidence/PHASE_02_R5/UNRESOLVED_FINDINGS.md` — R4 items carried (renumbered R4-1..R4-15), R5-F1..F12 and R6-F1..F8 dispositions added. **Nothing is closed** except the evidence-handling defects that are verifiable from this repository itself (REPRODUCE.log tracked; 7/7 reproducible). Closure of every finding requires the independent verdict **and** an Owner ruling. ERRATA-R14/R15/R16 remain OPEN; D1–D13 UNDECIDED; OARs PENDING_OWNER.

## ۷) Security implications

- Zero secrets/keys/tokens/credentials in this PR (tracked-path inventory reviewed; only policy prose mentions `PGPASSWORD` as unsupported; no `.env`, dumps, psql histories).
- The two PATs exposed in chat on 2026-12-24 remain unrotated; **rotation is an Owner action — never requested through this channel again.**
- Documentation-only: no runtime, dependency, permission, or infrastructure change; no deployment surface introduced.
- Connected apps (Google Drive / Supabase) were **not** used; no Production/Supabase calls.

## ۸) Owner authorization requirements (per change)

| Action | Authorization needed |
|---|---|
| **Push** of this branch to origin (5 commits ahead) | Owner (explicit command; agent cannot/does not push) |
| **Merge** of PR #1 | Owner decision — only after independent auditor verdict; agent never merges |
| Any T/H1/Production step | Explicit Owner authorization per gate (OAR-01/15/18/20/21… list); OAR-21 reviewer designation mandatory |
| Prod read-only verification | Owner license for Group A (OAR-15) and/or Group B (OAR-24; scope must name the new query set + SHA-256 comparison rule) |
| Frozen artifact modification | Explicit Owner authorization + re-audit; none granted or implied |
| Secret rotation / credential events | Owner authorization + immediate revocation channel |
| Default-branch pushes / protection changes | Prohibited to this agent; Owner only |

## ۹) History (kept for audit traceability)

- **R4** — delivered ddfa1de→a0e7abb→f8e742e; audited 2026-12-24 → verdict **NEEDS REMEDIATION** (items R5-F1..F12); raw `.log` evidence gitignored (silently dropped REPRODUCE.log → R4's "7/7" claim was not clone-reproducible); pre-R3 baseline identity undocumented.
- **R5** — remediation initially committed on superseded branch `remediation/r5-phase02-evidence` (65c7b83/a62d808); **cherry-picked** onto this branch as f8523f4/ddf3475 per audit instruction ("delivery must be on the existing PR branch"). Branch `remediation/r5-phase02-evidence` is redundant and must not be merged.
- **R6** (this state) — second-round items 1–6 applied (901e164, a11cee3); REPRODUCE.log tracked (46b8b7f); R4 `.log` evidence renamed to tracked `.txt` with historical banners; pre-R3 baseline identity recorded; verifier hardened; packet/findings/checklist/changelog updated.

## ۱۰) Next recommended action

1. **Owner**: rotate the exposed PATs (2026-12-24 pair + 2026-12-25 push token). Branch is pushed; PR #1 awaits independent re-verdict.
2. **Independent auditor**: review the actual PR #1 diff + `audit/evidence/PHASE_02_R5/**` (not this summary) and issue a re-verdict.
3. Only after a non-blocking verdict may the Owner rule on merge; gate-specific OAR steps begin only thereafter.

**Until then: H1 = BLOCKED · T = BLOCKED · PRODUCTION FORBIDDEN · MERGE = NOT AUTHORIZED.**
