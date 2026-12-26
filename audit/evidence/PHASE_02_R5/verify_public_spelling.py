#!/usr/bin/env python3
# verify_public_spelling.py — PHASE_02_R8 evidence helper (static regression check, binding)
# Enforces the PostgreSQL-supported spelling of the PUBLIC pseudo-role user name in EVERY
# has_*_privilege call in the spec: exactly 'public' (lower-case).
# PostgreSQL compares the role name case-sensitively: get_role_oid_or_public() performs
# strcmp(rolname, "public") == 0 -> ACL_ID_PUBLIC (src/backend/utils/adt/acl.c, PG16 source).
# 'PUBLIC' names a role that does not exist; at runtime it raises:
#   role "PUBLIC" does not exist
# Hence: 'public' PASS — 'PUBLIC' and every other case variant/spelling FAIL.
# Also rejects bare-word `public` used as an unquoted argument (it would parse as an
# identifier named public, not the pseudo-role literal) and string-literal grantee
# comparisons in aclexplode contexts (must be grantee = 0, integer).
import re, sys

path = sys.argv[1] if len(sys.argv) > 1 else "PHASE_02/T_INDEPENDENT_GATE_SPEC.md"
text = open(path, encoding="utf-8").read()
ID = r"(?:LORQ|LO[0-9]+[a-z0-9]?|RQ|V[0-9]+[a-z0-9]?|C[0-9]+[a-z0-9]?)"

query_lines = [ln for ln in text.splitlines() if re.match(rf"^{ID} \| ", ln)]
failures = []
checked_calls = 0

priv_call = re.compile(r"has_(?:table|column|function|sequence|schema|database|parameter)_privilege\s*\(\s*'([^']*)'")
for ln in text.splitlines():
    for m in priv_call.finditer(ln):
        arg = m.group(1)
        checked_calls += 1
        if arg == 'public':
            continue
        if arg.lower() == 'public':
            failures.append(f"invalid PUBLIC pseudo-role spelling {arg!r} (must be exactly 'public', lower-case; PostgreSQL compares case-sensitively) in line: {ln[:120]}")
        else:
            failures.append(f"unexpected quoted role literal {arg!r} (only the pseudo-role 'public' is permitted) in line: {ln[:120]}")

# bare-word role argument `public` (unquoted) inside privilege calls
bare = re.compile(r"has_(?:table|column|function|sequence|schema|database)_privilege\s*\(\s*[Pp][Uu][Bb][Ll][Ii][Cc]\b")
for ln in text.splitlines():
    if bare.search(ln):
        failures.append(f"bare 'public' pseudo-role argument (identifier, not literal) in has_*_privilege call in line: {ln[:120]}")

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
print("PUBLIC spelling regression check: OK (all spellings exactly 'public'; grantee = 0 integer form)")
sys.exit(0)
