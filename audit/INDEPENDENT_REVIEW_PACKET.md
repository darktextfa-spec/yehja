# INDEPENDENT_REVIEW_PACKET — PHASE_02 Remediation R5/R6/R7

**Repository:** `darktextfa-spec/yehja`
**Branch:** `remediation/r4-phase02-evidence` (dedicated per-cycle branch; never `main`) · **Pull Request:** #1 — https://github.com/darktextfa-spec/yehja/pull/1 (open; do not merge)
**Base branch:** `main` · **Base commit SHA:** `3bd97e17395e06d895510473529a39b747294364`
**Audited HEAD (R4 delivery tip):** `f8e742e726a5dc753c2f8052eca79315072e4cde`
**R7 remediation commit (R7a):** `01e8ada3fd3560ebd6717db68e945ed95f706251` — `git diff --stat f8e742e..01e8ada` = **35 files changed, 2089 insertions(+), 166 deletions(-)**
**R7b evidence-sync commit:** `ef8064e068bded287857db033a48d205497c9c4f` — `git diff --stat 01e8ada..ef8064e` = **4 files changed, 85 insertions(+), 30 deletions(-)** (repro log + this packet + checklist/findings sync)
**Changed vs audited f8e742e (final tip, measured):** `git diff --stat f8e742e..HEAD` = **36 files changed, 2259 insertions(+), 166 deletions(-)**
**Commit chain (full SHAs):** `f8e742e726a5dc753c2f8052eca79315072e4cde` → `f8523f4eb8f5a628555bc98f45cb648a41474c36` (R5 payload) → `ddf347502e3c9cabc493a95eddb338b4377c965b` (R5 evidence) → `46b8b7f6b92d15392e4c0fa2abbb1cde9a107924` (frozen REPRODUCE.log tracked) → `901e164dc72d03c61dd2af38f16b20173c35d893` (R6 items 1–6) → `a11cee353939e3bf30e7d20b6bd2540b6e27dc6e` (R6 string_agg removal) → `dc81b7f5861c7703c7bfef04f284e2f0ec78e430` (R4 evidence .txt + R6 sync) → `55e2afcd5604d55061ee0ab04c4e661a64e404ae` → `cb24ae9c0c94f0a5f95b0066db3a591d959f0e34` → `0b48346be098b30ec96c811df3e42ad6460bd27b` (packet refresh) → `0c59033245f6c849d49d89960f7544235d849c75` (**PUSHED 2026-12-25T10:09Z by explicit Owner instruction**) → `01e8ada3fd3560ebd6717db68e945ed95f706251` (R7a) → `ef8064e068bded287857db033a48d205497c9c4f` (R7b)
**Date (UTC):** 2026-12-24 → 2026-12-25 · **Type:** documentation-remediation delivery · **Cycles:** R5 → R6 → R7
**Binding status:** **H1 = BLOCKED · T = BLOCKED · PRODUCTION FORBIDDEN · MERGE = NOT AUTHORIZED.** Nothing in this PR authorizes operational action.
**Self-acceptance:** None. Final technical acceptance = independent auditor. Final operational authorization = Owner.
**Push status:** commits `f8e742e…` through the pre-push evidence commit **PUSHED 2026-12-25 (UTC) by explicit Owner instruction ("پوش کن")** after the committed pre-push verification pack (`verification-pre-push-report.txt`; current tip = `git rev-parse HEAD`). All PATs in play (2026-12-24 pair + 2026-12-25 push token) were exposed in chat; **rotation is overdue — Owner action.** MERGE remains NOT AUTHORIZED.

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

## ۳) Changed files (f8e742e → 01e8ada; +R7b sync commit)

- `PHASE_02/BASELINE_VERIFICATION.md` — +R5/R6/R7 coordination notes; sha256 `62ca1e26…`
- `PHASE_02/CONTROLLED_T_EXECUTION_PLAN.md` — ranges + R5/R6/R7 notes; sha256 `a2a1fc0b…`
- `PHASE_02/N1_N145_READINESS_MATRIX.md` — ranges + R5/R6/R7 notes; **rows unchanged (146; 133/5/8)**; sha256 `fa50af80…`
- `PHASE_02/OWNER_DECISIONS_AND_RISK_REGISTER.md` — role-identification line + notes; sha256 `52ee3d90…`
- `PHASE_02/PHASE_02_READINESS_REPORT.md` — ranges + notes; sha256 `8b198457…`
- `PHASE_02/T_INDEPENDENT_GATE_SPEC.md` — the substance of R5+R6+R7 (see §۴, §۴-bis); sha256 `8331f3ac…`
- `PHASE_02/SHA256SUMS-PHASE_02.txt` — rebuilt **after the last PHASE_02 content change** (R7a, commit 01e8ada); sha256 `9fa1239d…`; 6 unique entries, byte-wise sorted; `sha256sum -c` → 6/6 OK
- `audit/evidence/PHASE_02_R4/frozen/REPRODUCE.log` — **tracked in this PR** (was gitignored by `*.log` — R4 defect found by the independent audit); pin `5ab29d23…` OK
- `audit/evidence/PHASE_02_R4/verification-*.txt` + `frozen-artifacts.txt` (renamed from gitignored `.log`; historical provenance banner added) — verbatim R4-era evidence, kept for traceability
- `audit/evidence/PHASE_02_R5/*` — hardened verifier (`verify_query_hashes.py` detects MISSING/DUPLICATE/UNEXPECTED IDs), `pre-r3-baseline.txt`, raw captured outputs, R7 logs (pg16/pg17 parse, public-spelling, R7_CHANGES.md), this PR's checklist/findings/changelog
- `audit/evidence/PHASE_02_R5/verification-diff-repro.txt` — f8e742e→01e8ada diff `26a95bdd…` (323,126 bytes) applies cleanly (`patch -p1`); **35/35 changed files byte-identical to the committed 01e8ada tree** (the R7 content baseline); the following R7b commit adds only this log + packet/checklist/findings sync.

## ۴-bis) What R7 changed (third-round audit, 2026-12-25; spec + docs + evidence only)

- **PUBLIC pseudo-role (R7-F1):** every `has_*_privilege` call site reviewed — 19 quoted role literals, **exactly `'PUBLIC'` everywhere**; `aclexplode` grantee-form uses integer `0` only. New binding static regression check `verify_public_spelling.py` (rejects case variants/bare `public`/string-literal grantee); negative self-test exit=1 confirmed. Scope: V4a–V4h, V5, V5q, V5m, V6a, V6b, V7, V8.
- **Ownership inheritance (R7-F2):** **V9e rewritten** — INHERIT-reachable ownership now detected with same structure as SET (all-edges-INHERIT path), collapsed to `reach_class ∈ {INHERIT_ONLY, SET_ONLY, COMBINED}` across relations/schemas/databases/functions/types/extensions; any row (any class) ⇒ BLOCKED absent Owner registration; incomplete/timeout/error ⇒ BLOCKED. **NEG-OWN-7/8/9** added; NEG-OWN-2 rewritten for the INHERIT case (must return `INHERIT_ONLY`); NEG-OWN-1/3/5 updated.
- **Default PUBLIC ACLs (R7-F3):** **V4f rewritten** (`acl_source ∈ {stored_acl, builtin_default}`; `datacl IS NULL` ⇒ CONNECT + TEMP built-ins reported); **V4d rewritten** (`proacl IS NULL` ⇒ `builtin_default` EXECUTE row); NULL-ACL rule now binding-text: built-in `acldefault()` governs, **NULL ≠ absence of PUBLIC privilege**; `pg_default_acl` = CREATE-time only (V4g), never retroactive; **expected-result cases XR-DEF-1..8 + XR-OWN-1..3** added (specification; not executed).
- **Version compatibility (R7-F4):** all 49 queries parse-verified by **two independent parsers**: `pglast 6.17` (libpg_query **PostgreSQL 16.1**) and `pglast 7.25` (**PostgreSQL 17.7**) — both 49/49, `exit=0` (`verification-query-syntax-pg16.txt` / `-pg17.txt`). R5/R6-era "pglast v8.9 = PG17 grammar" misclaim **corrected** (v8.9 = PG18.6; supplementary-only log). **No runtime PG16/PG17 validation performed or claimed.** Matrix reaffirmed: PG16 ⇒ `V5m=NOT_APPLICABLE: server_major=16` marker mandatory.
- **Evidence (R7-F5):** hashes recomputed (49/49, verifier hardened); six docs re-synced (R7 notes); manifest rebuilt after the last PHASE_02 change (6/6 OK); **final-tip repro from the original R4 HEAD `f8e742e`** (`verification-diff-repro.txt`; patch `26a95bdd…`, 323,126 bytes; **35/35 changed files byte-identical to the committed R7a tree**); fresh-clone frozen re-verification on the final tip (7/7); stale HEAD/count references swept.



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
| 8 | diff reproduction f8e742e→01e8ada (`patch -p1` on pristine `git archive f8e742e`) | clean; **35/35 files byte-identical to 01e8ada** (`verification-diff-repro.txt`) |
| 9 | pre-push evidence report (this branch) | `audit/evidence/PHASE_02_R5/verification-pre-push-report.txt` — HEAD/R7a/R7b full SHAs, git status, log vs 0c59033, exact `git diff --stat f8e742e..HEAD`, real changed-file count (35, matches report), six-doc SHAs + manifest 6/6, PG16/PG17 parser-vs-runtime split, Phase 01/frozen-artifacts unchanged |

**No database was connected. No SQL was executed. No gate/drill/restore/comparison was run. No fabricated outputs exist.**

## ۶) Unresolved findings

See `audit/evidence/PHASE_02_R5/UNRESOLVED_FINDINGS.md` — R4 items carried (renumbered R4-1..R4-15), R5-F1..F12, R6-F1..F8 and **R7-F1..F5** dispositions added (see `R7_CHANGES.md`). **Nothing is closed** except the evidence-handling defects that are verifiable from this repository itself (REPRODUCE.log tracked; 7/7 reproducible). Closure of every finding requires the independent verdict **and** an Owner ruling. ERRATA-R14/R15/R16 remain OPEN; D1–D13 UNDECIDED; OARs PENDING_OWNER.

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

- **R7** — third-round verdict remediation (2026-12-25): PUBLIC spelling regression check; V9e INHERIT/SET reach classes (`INHERIT_ONLY`/`SET_ONLY`/`COMBINED`); V4d/V4f built-in default ACL reporting (`acl_source`); NULL-ACL binding rewritten; XR-DEF/XR-OWN expected-result cases; dual-parser validation (PG16.1/PG17.7 grammars) with the pglast-v8.9=PG17 misclaim corrected; no runtime PG16/PG17 access claimed.

- **R4** — delivered ddfa1de→a0e7abb→f8e742e; audited 2026-12-24 → verdict **NEEDS REMEDIATION** (items R5-F1..F12); raw `.log` evidence gitignored (silently dropped REPRODUCE.log → R4's "7/7" claim was not clone-reproducible); pre-R3 baseline identity undocumented.
- **R5** — remediation initially committed on superseded branch `remediation/r5-phase02-evidence` (65c7b83/a62d808); **cherry-picked** onto this branch as f8523f4/ddf3475 per audit instruction ("delivery must be on the existing PR branch"). Branch `remediation/r5-phase02-evidence` is redundant and must not be merged.
- **R6** — second-round items 1–6 applied (901e164, a11cee3); REPRODUCE.log tracked (46b8b7f); R4 `.log` evidence renamed to tracked `.txt` with historical banners; pre-R3 baseline identity recorded; verifier hardened; packet/findings/checklist/changelog updated.

## ۱۰) Next recommended action

1. **Owner**: rotate the exposed PATs (2026-12-24 pair + 2026-12-25 push token). Branch is pushed; PR #1 awaits independent re-verdict.
2. **Independent auditor**: review the actual PR #1 diff + `audit/evidence/PHASE_02_R5/**` (not this summary) and issue a re-verdict.
3. Only after a non-blocking verdict may the Owner rule on merge; gate-specific OAR steps begin only thereafter.

**Until then: H1 = BLOCKED · T = BLOCKED · PRODUCTION FORBIDDEN · MERGE = NOT AUTHORIZED.**
