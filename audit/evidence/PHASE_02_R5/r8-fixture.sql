-- r8-fixture.sql — PHASE_02_R8 CRITICAL-02 fixture (2026-12-25)
-- ISOLATED LOCAL DRILL-LIKE FIXTURE ONLY. Never runs on Production/Supabase/Staging.
-- Targets: a throwaway initdb'd local cluster (PG16.16 or PG17.12), unix socket only.
-- Purpose: verify the corrected 'public' spelling of has_*_privilege at RUNTIME and the
--          V9e ownership reach-class engine + default-ACL (builtin vs stored) semantics
--          (XR-DEF-1..8, XR-OWN-1..3). Creates roles/objects only inside the throwaway cluster.
\set ON_ERROR_STOP on
-- Reset is the DRIVER's job (shell-conditioned): it must run on a FRESH throwaway cluster
-- or after the driver reset sequence (DROP DATABASE -> DROP SCHEMA r8fix CASCADE ->
-- guarded DROP OWNED BY r8_owner/r8_def -> DROP ROLE IF EXISTS). Kept out of this file so
-- DROP OWNED is never executed against a nonexistent role (which would abort
-- ON_ERROR_STOP) and DROP ROLE is never blocked by pg_default_acl dependencies.
\echo '=== r8-fixture: create (fresh or driver-reset cluster expected) ==='

\echo '=== r8-fixture: roles ==='
CREATE ROLE r8_owner NOLOGIN;
CREATE ROLE r8_inh  NOLOGIN;
CREATE ROLE r8_set  NOLOGIN;
CREATE ROLE r8_comb NOLOGIN;
CREATE ROLE r8_none NOLOGIN;
CREATE ROLE r8_mid  NOLOGIN;
CREATE ROLE r8_deep NOLOGIN;
CREATE ROLE r8_def  NOLOGIN;
-- INHERIT-only edge (INHERIT TRUE, SET FALSE)
GRANT r8_owner TO r8_inh  WITH INHERIT TRUE, SET FALSE, ADMIN FALSE;
-- SET-only edge (INHERIT FALSE, SET TRUE)
GRANT r8_owner TO r8_set  WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;
-- COMBINED edge (INHERIT TRUE, SET TRUE)
GRANT r8_owner TO r8_comb WITH INHERIT TRUE,  SET TRUE,  ADMIN FALSE;
-- neither (INHERIT FALSE, SET FALSE)
GRANT r8_owner TO r8_none WITH INHERIT FALSE, SET FALSE, ADMIN FALSE;
-- nested SET-only chain: r8_deep -> r8_mid -> r8_owner
GRANT r8_owner TO r8_mid  WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;
GRANT r8_mid   TO r8_deep WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;

\echo '=== r8-fixture: objects owned by r8_owner ==='
CREATE SCHEMA r8fix AUTHORIZATION r8_owner;
CREATE TABLE r8fix.t_r8 (i int);
ALTER TABLE r8fix.t_r8 OWNER TO r8_owner;
CREATE SEQUENCE r8fix.s_r8;
ALTER SEQUENCE r8fix.s_r8 OWNER TO r8_owner;
CREATE FUNCTION r8fix.f_r8() RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT 1$$;
ALTER FUNCTION r8fix.f_r8() OWNER TO r8_owner;          -- proacl stays NULL (built-in EXECUTE to PUBLIC)
CREATE FUNCTION r8fix.f_revoke() RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT 2$$;
ALTER FUNCTION r8fix.f_revoke() OWNER TO r8_owner;
REVOKE EXECUTE ON FUNCTION r8fix.f_revoke() FROM PUBLIC; -- proacl stored, EXECUTE revoked from PUBLIC
CREATE FUNCTION r8fix.f_stored() RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT 3$$;
ALTER FUNCTION r8fix.f_stored() OWNER TO r8_owner;
GRANT EXECUTE ON FUNCTION r8fix.f_stored() TO PUBLIC;    -- proacl stored, EXECUTE granted to PUBLIC
CREATE TYPE r8fix.ty_r8 AS ENUM ('a','b');
ALTER TYPE r8fix.ty_r8 OWNER TO r8_owner;                -- typacl NULL (built-in USAGE to PUBLIC)

\echo '=== r8-fixture: default privileges (pg_default_acl) — CREATE-time only ==='
-- recorded BEFORE t_def is created; never retroactive
ALTER DEFAULT PRIVILEGES FOR ROLE r8_owner GRANT SELECT ON TABLES TO PUBLIC;
SET ROLE r8_owner;
CREATE TABLE r8fix.t_def (i int);   -- relacl := {=r/r8_owner}; pg_default_acl row grantee=0, objtype=r
RESET ROLE;

\echo '=== r8-fixture: databases (created by the driver via psql -c, autocommit) ==='
-- r8test: datacl NULL (built-in CONNECT+TEMP to PUBLIC)           -> XR-DEF-1 shape
-- r8test_stored: datacl stored equivalent to built-in ({=Tc/owner}) -> XR-DEF-2 shape

\echo '=== r8-fixture: done ==='
