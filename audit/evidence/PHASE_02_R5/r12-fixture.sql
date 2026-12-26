-- r12-fixture.sql — PHASE_02_R12 (2026-12-26)
-- ISOLATED LOCAL DRILL-LIKE FIXTURE ONLY. Never runs on Production/Supabase/Staging.
-- Fresh throwaway initdb'd clusters (PG16.16 / PG17.12) — unix socket only, listen_addresses=''.
-- Purpose: R12 — (1) MIXED SET→INHERIT reachability for membership-graph queries (V3/V9e/LO4);
--                 (2) GRANT OPTION (is_grantable) visibility for large-object ACLs and parameter ACL.
-- Engine probe window: called "R12 exploratory probe" — results disclosed in r12-EXPECTED.txt.
-- PostgreSQL 16/17 only. has_largeobject_privilege (PG18-only) is NOT used anywhere.
--
-- Scenario map (fixed LO OIDs; reserved range 710009..710014):
--   R12-MIX   LO-OWN  710009 : owned by r12_mix_owner                       (ownership via MIXED path)
--   R12-MIX   LO-ACLRW 710010 : GRANT SELECT, UPDATE TO r12_mix_owner       (usable via MIXED path)
--   R12-GO    LO-GO    710011 : GRANT SELECT, UPDATE TO r12_go WITH GRANT OPTION   (direct GO)
--   R12-PUB   LO-PUBGO 710012 : GRANT SELECT, UPDATE TO PUBLIC                 (public control; GRANT OPTION to PUBLIC is rejected by the engine)
--   R12-GO    LO-MIXGO 710013 : GRANT SELECT, UPDATE TO r12_mix_owner WITH GRANT OPTION (GO on mixed pivot)
--   R12-PUB   LO-PUB   710014 : GRANT UPDATE TO PUBLIC                      (plain public-update control)
--
-- Membership graph (mixed SET→INHERIT):
--   r12_mix_login --[SET TRUE, INHERIT FALSE]--> r12_mix_set --[INHERIT TRUE, SET FALSE]--> r12_mix_owner
-- Negative controls:
--   r12_mix_login2 --[SET FALSE, INHERIT FALSE]--> r12_mix_set              (fully disabled first edge)
--   r12_mix_login  --[SET TRUE, INHERIT FALSE]--> r12_mix_setinh_f
--   r12_mix_setinh_f --[INHERIT FALSE, SET FALSE]--> r12_mix_owner          (fully disabled suffix)
-- GRANT OPTION officers:
--   r12_go (LO GO holder, 710011)    · r12_go2 (parameter SET + ALTER SYSTEM GO)
--   r12_go2_m (INHERIT member of r12_go2 — option IS engine-usable through membership, see R12-R4)
--   r12_go_m  (INHERIT member of r12_go  — option IS engine-usable through membership, see R12-R4)
--   r12_plain2 / r12_pub_go (receivers/probers; PUBLIC GO is rejected engine-side — r12_pub_go is an unused receiver kept for completeness)
\set ON_ERROR_STOP on
\echo '=== r12-fixture: roles ==='
CREATE ROLE r12_mix_login NOLOGIN;
CREATE ROLE r12_mix_set NOLOGIN;
CREATE ROLE r12_mix_owner NOLOGIN;
CREATE ROLE r12_mix_login2 NOLOGIN;
CREATE ROLE r12_mix_setinh_f NOLOGIN;
CREATE ROLE r12_go NOLOGIN;
CREATE ROLE r12_go2 NOLOGIN;
CREATE ROLE r12_go2_m NOLOGIN;
CREATE ROLE r12_go_m NOLOGIN;
CREATE ROLE r12_plain2 NOLOGIN;
CREATE ROLE r12_pub_go NOLOGIN;
\echo '=== r12-fixture: memberships ==='
GRANT r12_mix_set TO r12_mix_login WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;
GRANT r12_mix_owner TO r12_mix_set WITH INHERIT TRUE, SET FALSE, ADMIN FALSE;
GRANT r12_mix_set TO r12_mix_login2 WITH INHERIT FALSE, SET FALSE, ADMIN FALSE;
GRANT r12_mix_setinh_f TO r12_mix_login WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;
GRANT r12_mix_owner TO r12_mix_setinh_f WITH INHERIT FALSE, SET FALSE, ADMIN FALSE;
GRANT r12_go2 TO r12_go2_m WITH INHERIT TRUE, SET FALSE, ADMIN FALSE;
GRANT r12_go TO r12_go_m WITH INHERIT TRUE, SET FALSE, ADMIN FALSE;
\echo '=== r12-fixture: large objects ==='
SET SESSION AUTHORIZATION r12_mix_owner;
SELECT lo_create(710009);   -- LO-OWN (owner r12_mix_owner)
RESET SESSION AUTHORIZATION;
SELECT lo_create(710010);   -- LO-ACLRW
SELECT lo_create(710011);   -- LO-GO
SELECT lo_create(710012);   -- LO-PUBGO
SELECT lo_create(710013);   -- LO-MIXGO
SELECT lo_create(710014);   -- LO-PUB
GRANT SELECT, UPDATE ON LARGE OBJECT 710010 TO r12_mix_owner;
GRANT SELECT, UPDATE ON LARGE OBJECT 710011 TO r12_go WITH GRANT OPTION;
GRANT SELECT, UPDATE ON LARGE OBJECT 710012 TO PUBLIC;
GRANT SELECT, UPDATE ON LARGE OBJECT 710013 TO r12_mix_owner WITH GRANT OPTION;
GRANT UPDATE ON LARGE OBJECT 710014 TO PUBLIC;
\echo '=== r12-fixture: V10 mixed-path coverage (table/sequence/function granted to option-role pivot) ==='
CREATE TABLE r12_mix_t (id integer primary key);
GRANT SELECT, INSERT, UPDATE, DELETE ON r12_mix_t TO r12_mix_owner;
CREATE SEQUENCE r12_mix_s;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE r12_mix_s TO r12_mix_owner;
CREATE FUNCTION r12_mix_f() RETURNS integer LANGUAGE sql AS 'SELECT 1';
GRANT EXECUTE ON FUNCTION r12_mix_f() TO r12_mix_owner;
\echo '=== r12-fixture: parameter grant options ==='
GRANT SET ON PARAMETER lo_compat_privileges TO r12_go2 WITH GRANT OPTION;
GRANT ALTER SYSTEM ON PARAMETER lo_compat_privileges TO r12_go2 WITH GRANT OPTION;
\echo '=== r12-fixture: done ==='
