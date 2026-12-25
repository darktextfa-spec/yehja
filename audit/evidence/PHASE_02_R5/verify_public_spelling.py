#!/usr/bin/env python3
# verify_public_spelling.py — PHASE_02_R7 evidence helper (static regression check, binding)
# Enforces the exact PostgreSQL-supported PUBLIC pseudo-role spelling in EVERY query line of
# §۰-ج (and anywhere else in the spec): calls of has_table_privilege / has_column_privilege /
# has_function_privilege / has_sequence_privilege / has_schema_privilege / has_database_privilege
# must pass exactly 'PUBLIC' (uppercase) whenever a PUBLIC pseudo-role is intended.
# Rejects: 'public', 'Public', 'PUBlic', ... (case variations) and any other pseudo-role spelling.
# Also rejects bare-word `public` as a role literal argument and checks aclexplode grantee=0
# (the catalog-correct PUBLIC representation) is used with aclexplode, never a literal.
import re, sys

path = sys.argv[1] if len(sys.argv) > 1 else "PHASE_02/T_INDEPENDENT_GATE_SPEC.md"
text = open(path, encoding="utf-8").read()
ID = r"(?:RQ|V[0-9]+[a-z0-9]?|C[0-9]+[a-z0-9]?)"

query_lines = [ln for ln in text.splitlines() if re.match(rf"^{ID} \| ", ln)]
failures = []
checked_calls = 0

priv_call = re.compile(r"has_(?:table|column|function|sequence|schema|database)_privilege\s*\(\s*'([^']*)'")
for ln in text.splitlines():
    for m in priv_call.finditer(ln):
        arg = m.group(1)
        checked_calls += 1
        if arg == 'PUBLIC':
            continue
        if arg.lower() == 'public':
            failures.append(f"invalid PUBLIC spelling {arg!r} (must be exactly 'PUBLIC') in line: {ln[:120]}")
        else:
            failures.append(f"unexpected quoted role literal {arg!r} (only 'PUBLIC' is permitted) in line: {ln[:120]}")

# bare-word role argument `public` (unquoted lowercase) inside privilege calls
bare = re.compile(r"has_(?:table|column|function|sequence|schema|database)_privilege\s*\(\s*public\b", re.IGNORECASE)
for ln in text.splitlines():
    m = bare.search(ln)
    if m and "'public'" not in ln.lower():
        failures.append(f"bare 'public' pseudo-role argument in has_*_privilege call in line: {ln[:120]}")

# aclexplode PUBLIC must be grantee = 0 (integer), never a string literal
strlit = re.compile(r"grantee\s*=\s*'", re.IGNORECASE)
for ln in text.splitlines():
    if strlit.search(ln):
        failures.append(f"grantee compared to a string literal (must be grantee = 0) in line: {ln[:120]}")

print(f"has_*_privilege quoted role literals checked: {checked_calls}")
print(f"query lines checked: {len(query_lines)}")
if failures:
    print("\n".join("FAIL " + f for f in failures))
    print(f"\nPUBLIC spelling regression check: FAILED ({len(failures)} violation(s))")
    sys.exit(1)
print("PUBLIC spelling regression check: OK (all spellings exactly 'PUBLIC'; grantee = 0 integer form)")
sys.exit(0)
