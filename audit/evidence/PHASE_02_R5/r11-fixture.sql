-- r11-fixture.sql — PHASE_02_R11 (2026-12-26)
-- ISOLATED LOCAL DRILL-LIKE FIXTURE ONLY. Never runs on Production/Supabase/Staging.
-- Targets: freshly re-created throwaway initdb'd local clusters (PG16.16 / PG17.12),
-- unix socket only, listen_addresses=''. Reset is the DRIVER's job (fresh clusters).
-- Purpose: R11 — PostgreSQL Large Object coverage:
--   ACLs via pg_largeobject_metadata.lomacl (aclexplode), PUBLIC / direct / INHERIT /
--   SET-reachable evaluated separately; LO ownership (incl. membership-reachable);
--   lo_compat_privileges status + change-privilege via has_parameter_privilege.
-- PostgreSQL 16/17 only. has_largeobject_privilege (PG18-only) is NOT used anywhere.
-- Scenarios (fixed LO OIDs; reserved range 710001..710005):
--   S1 LO-A    710001 : GRANT UPDATE TO r11_a                          (direct grant)
--   S2 LO-PUB  710002 : GRANT UPDATE TO PUBLIC                          (PUBLIC grant)
--   S4 LO-IS   710003 : GRANT UPDATE TO r11_a                          (probed via INHERIT/SET members)
--   S5 LO-OWN  710004 : owner r11_own, no ACEs (NULL lomacl)            (ownership INHERIT/SET)
--   S6 LO-DEF  710005 : owner postgres, no ACEs (NULL lomacl)           (empty ACL + owner default)
\set ON_ERROR_STOP on
\echo '=== r11-fixture: roles ==='
CREATE ROLE r11_a      NOLOGIN;   -- S1/S3/S4 direct UPDATE grantee
CREATE ROLE r11_inh    NOLOGIN;   -- INHERIT TRUE member of r11_a (hop 1)
CREATE ROLE r11_inh2   NOLOGIN;   -- INHERIT TRUE member of r11_inh (hop 2)
CREATE ROLE r11_inh_f  NOLOGIN;   -- INHERIT FALSE member of r11_a  (control)
CREATE ROLE r11_set    NOLOGIN;   -- SET TRUE member of r11_a
CREATE ROLE r11_set2   NOLOGIN;   -- SET TRUE member of r11_set    (multi-hop SET)
CREATE ROLE r11_plain  NOLOGIN;   -- NEGATIVE CONTROL: granted nothing
CREATE ROLE r11_own    NOLOGIN;   -- owns LO-OWN (710004)
CREATE ROLE r11_own_inh NOLOGIN;  -- INHERIT TRUE member of r11_own
CREATE ROLE r11_own_set NOLOGIN;  -- SET TRUE member of r11_own
CREATE ROLE r11_p      NOLOGIN;   -- holds SET privilege on lo_compat_privileges
CREATE ROLE r11_p_inh  NOLOGIN;   -- INHERIT TRUE member of r11_p
CREATE ROLE r11_p_set  NOLOGIN;   -- SET TRUE member of r11_p
CREATE ROLE r11_p_inh_f NOLOGIN;  -- INHERIT FALSE member of r11_p (control)
CREATE ROLE r11_pub    NOLOGIN;   -- spare probe role (unused grants)
\echo '=== r11-fixture: grants ==='
GRANT r11_a TO r11_inh    WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;
GRANT r11_inh TO r11_inh2 WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;
GRANT r11_a TO r11_inh_f  WITH INHERIT FALSE, SET FALSE, ADMIN FALSE;
GRANT r11_a TO r11_set    WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;
GRANT r11_set TO r11_set2 WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;
GRANT r11_own TO r11_own_inh WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;
GRANT r11_own TO r11_own_set WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;
GRANT SET ON PARAMETER lo_compat_privileges TO r11_p;
GRANT r11_p TO r11_p_inh   WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;
GRANT r11_p TO r11_p_set   WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;
GRANT r11_p TO r11_p_inh_f WITH INHERIT FALSE, SET FALSE, ADMIN FALSE;
\echo '=== r11-fixture: large objects ==='
SELECT lo_create(710001);   -- LO-A
SELECT lo_create(710002);   -- LO-PUB
SELECT lo_create(710003);   -- LO-IS
SET SESSION AUTHORIZATION r11_own;
SELECT lo_create(710004);   -- LO-OWN (owned by r11_own)
RESET SESSION AUTHORIZATION;
SELECT lo_create(710005);   -- LO-DEF (owned by postgres)
\echo '=== r11-fixture: LO grants ==='
GRANT UPDATE ON LARGE OBJECT 710001 TO r11_a;
GRANT UPDATE ON LARGE OBJECT 710002 TO PUBLIC;
GRANT UPDATE ON LARGE OBJECT 710003 TO r11_a;
\echo '=== r11-fixture: done ==='
