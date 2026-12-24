#!/usr/bin/env python3
# verify_query_hashes.py — PHASE_02_R5 evidence helper (documentation-only audit aid)
# Recomputes sha256 of the fixed query texts embedded in T_INDEPENDENT_GATE_SPEC.md §۰-ج
# code blocks and compares them with the recorded SHA-256 blocks in the same file.
# Usage: python3 verify_query_hashes.py [path/to/T_INDEPENDENT_GATE_SPEC.md]
import hashlib
import re
import sys

path = sys.argv[1] if len(sys.argv) > 1 else "PHASE_02/T_INDEPENDENT_GATE_SPEC.md"
lines = open(path, encoding="utf-8").read().splitlines()
ID = r"(?:RQ|V[0-9]+[a-z]?|C[0-9]+[a-z]?)"
code_q, in_code, buf = {}, False, []
for ln in lines:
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
hashes = {}
for ln in lines:
    m = re.match(rf"^({ID}) ([0-9a-f]{{64}})$", ln.strip())
    if m:
        hashes[m.group(1)] = m.group(2)

groupA = (["RQ", "V1", "V2", "V3"] + [f"V4{c}" for c in "abcdefg"] + ["V5", "V6a", "V6b", "V7", "V8"]
          + [f"V9{c}" for c in "abcd"])
groupB = ([f"C1{c}" for c in "abcdefghijkl"] + ["C2a", "C2b", "C3a"]
          + ["C4a", "C4b", "C4c", "C4d", "C4e", "C4g", "C4h"])
total = len(groupA) + len(groupB)
ok = 0
for k in groupA + groupB:
    h = hashlib.sha256(code_q[k].encode()).hexdigest()
    rec = hashes.get(k)
    ok += h == rec
    print(f"{k:4} {h}  recorded={rec}  {'MATCH' if h == rec else 'MISMATCH'}")
print()
print(f"queries: {len(code_q)} | recorded: {len(hashes)} | MATCH {ok}/{total}")
sys.exit(0 if (ok == total and len(code_q) == len(hashes) == total) else 1)
