#!/usr/bin/env python3
# verify_query_syntax.py — PHASE_02_R5/R7 evidence helper (documentation-only audit aid)
# REAL syntax validation of every §۰-ج query using libpg_query (pglast) — no database is connected.
# Run under BOTH pinned parser environments to record per-version grammar results:
#   /tmp/venv-pg16  -> pglast 6.17  (libpg_query PostgreSQL 16.1)  -> verification-query-syntax-pg16.txt
#   /tmp/venv-pg17  -> pglast 7.25  (libpg_query PostgreSQL 17.7)  -> verification-query-syntax-pg17.txt
# The grammar label is auto-detected via pglast.get_postgresql_version(); nothing is asserted about
# any server version beyond what libpg_query reports. NO database is connected at any point.
# psql-only constructs are normalized exactly the way the spec's runner contract specifies:
#   :'name'      (psql quoted literal)      -> 'name'
#   ⟦SCH:schema⟧ (identifier placeholder)   -> _sch   (matches allowlist regex ^[a-z_][a-z0-9_]{0,62}$)
#   ⟦TBL:table⟧  (identifier placeholder)   -> _tbl   (matches allowlist regex ^[a-z_][a-z0-9_]{0,62}$)
#   ⟦COL:pk⟧     (identifier placeholder)   -> _pk    (matches allowlist regex)
# Any query that fails to parse is a hard failure (exit 1).
import re
import sys

try:
    import pglast
except ImportError:
    print("FATAL: pglast (libpg_query) not importable — refusing to claim syntax validation")
    sys.exit(2)

PG_VER = pglast.get_postgresql_version()
print(f"parser: pglast {pglast.__version__} (libpg_query PostgreSQL {PG_VER[0]}.{PG_VER[1]} grammar)")

path = sys.argv[1] if len(sys.argv) > 1 else "PHASE_02/T_INDEPENDENT_GATE_SPEC.md"
text = open(path, encoding="utf-8").read()

ID = r"(?:LORQ|LO[0-9]+[a-z0-9]?|RQ|V[0-9]+[a-z0-9]?|C[0-9]+[a-z0-9]?)"
code_q, in_code, buf = {}, False, []
for ln in text.splitlines():
    if ln.strip() == "```":
        if in_code:
            for cl in buf:
                m = re.match(rf"^({ID}) \| (.+)$", cl)
                if m:
                    code_q[m.group(1)] = m.group(2)
            in_code, buf = False, []
        else:
            in_code = True
        continue
    if in_code:
        buf.append(ln)

def unsubstituted(norm: str) -> list:
    # report psql markers that remain OUTSIDE string literals (raw regex would false-positive
    # on literals like '<domain:' which legitimately contain a colon-quote sequence)
    out, i, in_str = [], 0, False
    bad = []
    while i < len(norm):
        ch = norm[i]
        if ch == "'":
            if in_str and i + 1 < len(norm) and norm[i + 1] == "'":
                i += 2; continue
            in_str = not in_str; i += 1; continue
        if not in_str and ch == ":" and i + 1 < len(norm) and norm[i + 1] == "'":
            bad.append(":'")
        if ch in "⟦⟧":
            bad.append(ch)
        i += 1
    return bad

def normalize(q: str) -> str:
    # psql :'var' -> 'x', done with a single-pass scanner that never touches bytes inside
    # a single-quoted string literal (our queries contain literals like '<domain:' that would
    # fool a naive regex). Also handles doubled '' escapes.
    out, i, in_str = [], 0, False
    while i < len(q):
        ch = q[i]
        if ch == "'":
            if in_str and i + 1 < len(q) and q[i + 1] == "'":
                out.append("''"); i += 2; continue
            in_str = not in_str; out.append(ch); i += 1; continue
        if not in_str and ch == ":" and i + 1 < len(q) and q[i + 1] == "'":
            j = q.index("'", i + 2)
            out.append("'x'"); i = j + 1; continue
        out.append(ch); i += 1
    q = "".join(out)
    q = q.replace("⟦SCH:schema⟧", "_sch")   # identifier placeholder -> allowlisted identifier
    q = q.replace("⟦TBL:table⟧", "_tbl")   # identifier placeholder -> allowlisted identifier
    q = q.replace("⟦COL:pk⟧", "_pk")       # identifier placeholder -> allowlisted identifier
    return q

failures = 0
for k in sorted(code_q, key=lambda s: (len(s), s)):
    q = code_q[k]
    norm = normalize(q)
    leftover = unsubstituted(norm)
    try:
        stmts = pglast.parse_sql(norm)
        detail = f"parsed {len(stmts)} stmt"
        ok = True
    except Exception as e:  # libpg_query raises ParseError/PglastError subclasses
        detail = f"PARSE ERROR: {e}"
        ok = False
    if leftover:
        ok = False
        detail += f" | leftover unsubstituted markers: {leftover}"
    print(f"{'PASS' if ok else 'FAIL'} {k:4} {detail}")
    failures += not ok
print()
print(f"queries parsed: {len(code_q)} | failures: {failures} | pglast {pglast.__version__} (libpg_query PostgreSQL {PG_VER[0]}.{PG_VER[1]} grammar)")
sys.exit(0 if failures == 0 else 1)
