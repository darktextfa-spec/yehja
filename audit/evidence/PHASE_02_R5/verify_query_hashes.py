#!/usr/bin/env python3
# verify_query_hashes.py — PHASE_02 (R5/R6/R11) evidence helper (documentation-only audit aid)
# R11 (2026-12-26): ID grammar extended with LORQ / LO1..LO6 / C1m / C1n / C4i / C4j (60 registered queries).
# Recomputes sha256 of every fixed query embedded in T_INDEPENDENT_GATE_SPEC.md §۰-ج
# and compares with the recorded SHA-256 blocks. HARDENED (R6):
#   - detects MISSING query IDs (recorded hash with no code-block query)
#   - detects DUPLICATE IDs (same ID twice in code blocks or in recorded lists)
#   - detects UNEXPECTED IDs (code-block or recorded ID not in the canonical set)
#   - cross-checks total counts; exit 1 on ANY anomaly (never print success early)
# Usage: python3 verify_query_hashes.py [path/to/T_INDEPENDENT_GATE_SPEC.md]
import hashlib
import re
import sys
from collections import Counter

path = sys.argv[1] if len(sys.argv) > 1 else "PHASE_02/T_INDEPENDENT_GATE_SPEC.md"
text = open(path, encoding="utf-8").read()
lines = text.splitlines()
ID = r"(?:LORQ|LO[0-9]+[a-z0-9]?|RQ|V[0-9]+[a-z0-9]?|C[0-9]+[a-z0-9]?)"

EXPECTED = (["RQ", "LORQ", "V1", "V2", "V3"] + [f"V4{c}" for c in "abcdefgh"]
            + ["V5", "V5m", "V5q", "V6a", "V6b", "V7", "V8"]
            + [f"V9{c}" for c in "abcde"] + [f"V10{c}" for c in "abc"]
            + [f"LO{c}" for c in "123456"]
            + [f"C1{c}" for c in "abcdefghijkl"] + ["C1m", "C1n"] + ["C2a", "C2b", "C3a"]
            + ["C4a", "C4b", "C4c", "C4d", "C4e", "C4g", "C4h"] + ["C4i", "C4j"])
EXPECTED_SET = set(EXPECTED)

code_hits, in_code, buf = [], False, []
for ln in lines:
    if ln.strip() == "```":
        if in_code:
            for cl in buf:
                m = re.match(rf"^({ID}) \| (.+)$", cl)
                if m:
                    code_hits.append((m.group(1), m.group(2)))
            in_code, buf = False, []
        else:
            in_code = True
        continue
    if in_code:
        buf.append(ln)

rec_hits = []
for ln in lines:
    m = re.match(rf"^({ID}) ([0-9a-f]{{64}})$", ln.strip())
    if m:
        rec_hits.append((m.group(1), m.group(2)))

ok = True
code_counts = Counter(k for k, _ in code_hits)
rec_counts = Counter(k for k, _ in rec_hits)

for k, n in sorted(code_counts.items()):
    if n > 1:
        print(f"DUPLICATE query id in code blocks: {k} x{n}"); ok = False
for k, n in sorted(rec_counts.items()):
    if n > 1:
        print(f"DUPLICATE recorded hash id: {k} x{n}"); ok = False
for k in sorted(set(code_counts) - EXPECTED_SET):
    print(f"UNEXPECTED query id in code blocks: {k}"); ok = False
for k in sorted(set(rec_counts) - EXPECTED_SET):
    print(f"UNEXPECTED recorded id: {k}"); ok = False
for k in sorted(EXPECTED_SET - set(code_counts)):
    print(f"MISSING query (no code block): {k}"); ok = False
for k in sorted(EXPECTED_SET - set(rec_counts)):
    print(f"MISSING recorded hash: {k}"); ok = False

code_q = dict(code_hits)
rec_q = dict(rec_hits)
match = 0
for k in EXPECTED:
    if k in code_q and k in rec_q:
        h = hashlib.sha256(code_q[k].encode()).hexdigest()
        same = h == rec_q[k]
        match += same
        print(f"{k:4} {h}  recorded={rec_q[k]}  {'MATCH' if same else 'MISMATCH'}")
        ok = ok and same

total = len(EXPECTED)
print()
print(f"queries in code blocks: {len(code_hits)} | recorded hashes: {len(rec_hits)} | expected ids: {total} | MATCH {match}/{total}")
print("integrity:", "OK" if ok else "FAILED")
sys.exit(0 if (ok and len(code_hits) == len(rec_hits) == total and match == total) else 1)
