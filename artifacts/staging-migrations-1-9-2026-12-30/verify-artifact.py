#!/usr/bin/env python3
"""Read-only verifier for the staged 1-9 artifact.

It contacts no DB and makes no network calls. It validates the declared phase layout,
all SQL hashes, and the hard exclusion of migration 10.
"""
from __future__ import annotations
import hashlib
import json
import sys
from pathlib import Path

ART = Path(__file__).resolve().parent
PHASE_A = [
    '20261227081555_place_order_transactional.sql',
    '20261227091500_cancel_order_transactional.sql',
    '20261227093000_support_tickets.sql',
    '20261227120000_coupon_admin_update_transactional.sql',
    '20261229110400_quote_coupon_phone_audience_fail_closed.sql',
    '20261229210000_coupon_check_rate_limit.sql',
    '20261229211000_ticket_append_reply.sql',
    '20261229212000_abandoned_cart_claim.sql',
]
PHASE_B = ['20261227094500_rls_tightening.sql']
FORBIDDEN_VERSION = '20261230100000'
FORBIDDEN_FILE = FORBIDDEN_VERSION + '_abandoned_cart_coupon_issue_unique.sql'
FORBIDDEN_MARKERS = ['yehja_coupons_abandoned_cart_issue_unique']

def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as fh:
        for chunk in iter(lambda: fh.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()

def fail(message: str) -> None:
    print(f'VERIFY-ARTIFACT: FAIL — {message}')
    sys.exit(1)

def main() -> None:
    expected_rel = [f'phase-a/migrations/{n}' for n in PHASE_A] + [f'phase-b/migrations/{n}' for n in PHASE_B]
    actual_rel = sorted(str(p.relative_to(ART)) for p in ART.rglob('*.sql'))
    if sorted(expected_rel) != actual_rel:
        fail(f'SQL set mismatch: expected={sorted(expected_rel)} got={actual_rel}')
    for p in ART.rglob('*'):
        if p.is_file() and (FORBIDDEN_VERSION in p.name or p.name == FORBIDDEN_FILE):
            fail(f'migration 10 filename/version marker present: {p}')
    manifest_path = ART / 'MANIFEST.json'
    sums_path = ART / 'SHA256SUMS'
    if not manifest_path.is_file() or not sums_path.is_file():
        fail('MANIFEST.json or SHA256SUMS missing')
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    if manifest.get('migration_10_excluded') is not True:
        fail('manifest does not explicitly exclude migration 10')
    execution = manifest.get('execution') or {}
    for key in ('blind_db_push_allowed', 'hand_psql_allowed'):
        if execution.get(key) is not False:
            fail(f'manifest does not set {key}=false')
    if execution.get('requires_owner_approval') is not True:
        fail('manifest does not require owner approval')
    sequence = [entry.get('path') for entry in manifest.get('apply_sequence', [])]
    if sequence != expected_rel:
        fail(f'apply_sequence mismatch: {sequence}')
    if any(FORBIDDEN_VERSION in str(entry) for entry in manifest.get('apply_sequence', [])):
        fail('manifest apply_sequence contains migration 10')
    declared = {entry['path']: entry for entry in manifest.get('files', [])}
    if sorted(declared) != sorted(expected_rel):
        fail('manifest files list does not equal phase A + phase B')
    for rel in expected_rel:
        path = ART / rel
        raw = path.read_bytes()
        haystack = raw.decode('utf-8', errors='ignore').lower()
        for marker in FORBIDDEN_MARKERS:
            if marker.lower() in haystack:
                fail(f'{rel} contains migration 10 marker {marker!r}')
        digest = sha256(path)
        if declared[rel].get('sha256') != digest:
            fail(f'{rel}: SHA-256 mismatch vs manifest')
        if declared[rel].get('bytes') != len(raw):
            fail(f'{rel}: byte count mismatch vs manifest')
    sums = {}
    for raw_line in sums_path.read_text(encoding='utf-8').splitlines():
        if raw_line.strip():
            digest, rel = raw_line.split(None, 1)
            sums[rel.strip()] = digest
    for rel, digest in sums.items():
        path = ART / rel
        if not path.is_file():
            fail(f'SHA256SUMS references missing file: {rel}')
        if sha256(path) != digest:
            fail(f'SHA256SUMS mismatch: {rel}')
    for required in ['MANIFEST.json', 'README.md', 'verify-artifact.py']:
        if required not in sums:
            fail(f'SHA256SUMS does not cover {required}')
    print('VERIFY-ARTIFACT: PASS — phase A has migrations 1-3,5-9; phase B holds migration 4; migration 10 is absent; no database was contacted.')

if __name__ == '__main__':
    main()
