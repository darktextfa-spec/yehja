# UNRESOLVED_FINDINGS — PHASE_02_R4 (2026-12-23)

These items are **not closed** by this PR. Listing them is part of the evidence; the independent auditor and the Owner must rule on each.

## A. Governance / authorization (all PENDING_OWNER — silence = deny)

1. **No verdict from the independent reviewer/auditor exists** for the R3 documentation package. `ChatGPT` provides technical verdicts only and cannot sign Operational authorization.
2. **OAR-01..OAR-24** — none registered/approved in this workspace. Required now for any gate path: **OAR-01** (P0 baseline + trust-bootstrap registration), **OAR-21** (designate an independent human Reviewer or authenticated external review service — ChatGPT cannot be the signer), **OAR-22** (public-key fingerprint registration + per-fingerprint verification method), **OAR-23** (trust bootstrap & revocation policy). Future prerequisites: OAR-02..OAR-17, OAR-19. **OAR-24** only if Prod comparisons are wanted. **OAR-15** scoped to Group A (role verification) only.
3. **No T/H1 authorization; no H1 pepper/M3 decision (OAR-14); no D1–D13 decision** — agent selected none.
4. **No operational execution of any kind was performed** (no DB session, no SQL, no migrations, no restore/backup, no Supabase/Production access, no gate run).

## B. Open errata / decisions (binding on claims)

5. **ERRATA-R14** OPEN · **ERRATA-R15** OPEN · **ERRATA-R16** OPEN — until an independent verdict is registered, no release/H1 claims.
6. **ERRATA-R21** DECIDED — **RETAINED** (pin anchor only); unchanged here.
7. **D1–D13 UNDECIDED** (D7: no exception granted; D8/D11: no policy approved).

## C. Technical residuals

8. **Group B Production comparisons are BLOCKED** pending an explicit Owner scope grant (OAR-24) with endpoint/db/schema/table lists, bucket profile (file+sha256), ceilings, UTC window, expiry. Until then every Prod comparison = DEFER/BLOCKED (never invented PASS). Denied-write tests run only on the disposable drill.
9. **RQ ≠ identity** — Read-only Session Check proves only `transaction_read_only=on`; endpoint identity rests solely on G2 transport verification.
10. **db_temp=t (V6b) is default on PostgreSQL** — must be Owner-acknowledged as residual before "role proven read-only" can be claimed for Prod; otherwise G6/G7/P8 comparisons remain DEFER.
11. **Query-hash audit script class bug (disclosed):** earlier audit reported 29/29 due to `[a-d]`/`[a-e]` ID class; corrected to `[a-f]` → **32/32**. No document bytes were affected (spec hash list was already correct). All downstream claims updated accordingly.
12. **Manifest scope:** `SHA256SUMS-PHASE_02.txt` covers exactly the six PHASE_02 docs; it does not attest to frozen artifacts beyond the pins in `frozen-artifacts.log` and cannot authenticate any Owner decision by itself.
13. **Phase 01 accepted artifacts remain frozen**; no claims about them are made or modified here.

## D. Delivery constraints (this PR)

14. **Branch/remote/auth not yet exercised** — see PR discussion: per Owner's answers, the local `/home/user/yehja` repo is the intended clone; `gh_with_creds` selected (Owner configures credentials). The PR is created only after the Owner sanitizes the working tree and configures access; otherwise this package remains staging-only and **no GitHub object is claimed to exist**.
15. **Excluded from this PR:** the 27 pre-existing modified storefront files and 56 untracked entries (unrelated, not audit scope, never touched); `node_modules/`, `dist/`; Phase 01 binaries; connectivity to any Production system.
