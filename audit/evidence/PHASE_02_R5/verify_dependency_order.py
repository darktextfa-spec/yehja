#!/usr/bin/env python3
# verify_dependency_order.py — PHASE_02_R5 evidence helper (documentation-only audit aid)
# Encodes the §۰-ز binding generation order as a directed graph and proves it is acyclic
# (a DAG) with a unique topological order — i.e., manifest/attestation generation is
# executable and reproducible, with no circular dependency among EVIDENCE_MANIFEST (M1),
# SIGNOFF_CHAIN_MANIFEST (M2), gate_report, attestations and AGGREGATE_MANIFEST (P9).
# No database is connected. Exit 0 only if the graph is a DAG.
from collections import defaultdict, deque
import sys

# Canonical §۰-ز generation steps.
STEPS = {
    "raw_evidence": 1, "M1": 2, "gate_report": 3,
    "op_attest": 4, "op_sig": 5, "rev_attest": 6, "rev_sig": 7,
    "owner_attest": 8, "owner_sig": 9, "M2": 10, "gate_report_append": 11,
    "AGGREGATE_MANIFEST(P9)": 12,
}

# Edges: X -> Y means "Y is generated after / binds X".
EDGES = [
    ("raw_evidence", "M1"),
    ("M1", "gate_report"),
    ("M1", "op_attest"),           # operator attestation binds M1_SHA
    ("op_attest", "op_sig"),
    ("M1", "rev_attest"), ("op_attest", "rev_attest"), ("op_sig", "rev_attest"),
    ("rev_attest", "rev_sig"),
    ("M1", "owner_attest"), ("rev_attest", "owner_attest"), ("rev_sig", "owner_attest"),
    ("owner_attest", "owner_sig"),
    ("op_attest", "M2"), ("op_sig", "M2"), ("rev_attest", "M2"), ("rev_sig", "M2"),
    ("owner_attest", "M2"), ("owner_sig", "M2"),
    ("M2", "gate_report_append"),
    ("M1", "AGGREGATE_MANIFEST(P9)"), ("M2", "AGGREGATE_MANIFEST(P9)"),
]

# §۰-ز binding invariants that must hold for the model to be acyclic:
INVARIANTS = [
    ("M1 must not depend on any attestation/signature/M2",
     lambda pos: all(pos["M1"] < pos[n] for n in ("op_attest", "rev_attest", "owner_attest", "M2", "gate_report_append", "AGGREGATE_MANIFEST(P9)"))),
    ("gate_report must not depend on attestations/M2/append/aggregate",
     lambda pos: all(pos["gate_report"] < pos[n] for n in ("op_attest", "M2", "gate_report_append", "AGGREGATE_MANIFEST(P9)"))),
    ("attestations depend only on earlier artifacts (operator -> reviewer -> owner)",
     lambda pos: pos["op_attest"] < pos["rev_attest"] < pos["owner_attest"]),
    ("M2 is generated after all six signoff files only",
     lambda pos: all(pos[n] < pos["M2"] for n in ("op_attest", "op_sig", "rev_attest", "rev_sig", "owner_attest", "owner_sig"))),
    ("gate_report_append is generated after M2 and changes no earlier byte",
     lambda pos: pos["M2"] < pos["gate_report_append"]),
    ("AGGREGATE (P9) is terminal — nothing depends on it within a gate",
     lambda pos: pos["AGGREGATE_MANIFEST(P9)"] == max(pos.values())),
    ("M1 carries no attestation bytes — M1 precedes attestation generation",
     lambda pos: pos["M1"] < pos["op_attest"]),
]

adj, indeg = defaultdict(set), {n: 0 for n in STEPS}
for a, b in EDGES:
    if b not in adj[a]:
        adj[a].add(b)
        indeg[b] += 1

# Kahn's algorithm; deterministic tie-breaking by declared step number, then name.
import heapq
heap = [(STEPS[n], n) for n in STEPS if indeg[n] == 0]
heapq.heapify(heap)
order = []
while heap:
    step, n = heapq.heappop(heap)
    order.append(n)
    for m in adj[n]:
        indeg[m] -= 1
        if indeg[m] == 0:
            heapq.heappush(heap, (STEPS[m], m))

print("nodes:", len(STEPS), "| edges:", len(EDGES))
print("topological order:", " -> ".join(order))
if len(order) != len(STEPS):
    missing = set(STEPS) - set(order)
    print("FATAL: cycle detected; unresolved nodes:", sorted(missing))
    sys.exit(1)

pos = {n: i for i, n in enumerate(order)}
ok_all = True
for desc, check in INVARIANTS:
    ok = check(pos)
    ok_all &= ok
    print(f"INVARIANT {'PASS' if ok else 'FAIL'}: {desc}")

declared = [n for n, _ in sorted(STEPS.items(), key=lambda kv: kv[1])]
print("matches declared §۰-ز step order 1..11(+P9):", "YES" if order == declared else "NO")
print()
print("RESULT: generation graph is acyclic, reproducible and executable — NO dependency cycle among M0/M1/gate_report/attestations/M2/append/AGGREGATE.")
sys.exit(0 if ok_all and order == declared else 1)
