-- r9-fixture.sql — PHASE_02_R9 (2026-12-25)
-- ISOLATED LOCAL DRILL-LIKE FIXTURE ONLY. Never runs on Production/Supabase/Staging.
-- Targets: a throwaway initdb'd local cluster (PG16.16 or PG17.12), unix socket only.
-- Purpose: R9 — definitive repair of R8-F2 (both-disabled membership edges reported as
--          reachable by V9e/V3). Covers the ten mandatory scenarios:
--          1  INHERIT=true  SET=false    r9_inh -> r9_a
--          2  INHERIT=false SET=true     r9_set -> r9_a
--          3  INHERIT=true  SET=true     r9_both -> r9_a                (COMBINED single edge)
--          4  INHERIT=false SET=false    r9_none -> r9_a                (NEG-OWN-9 requirement)
--          5  multi-hop SET-only         r9_s1 -> r9_s2 -> r9_a
--          6  multi-hop INHERIT-only     r9_i1 -> r9_i2 -> r9_a
--          7  alternative paths          r9_alt -(direct SET)-> r9_a  AND  r9_alt -(INHERIT)-> r9_b -(INHERIT)-> r9_a
--          8  ADMIN-only edge            r9_adm -> r9_a  (admin_option=true, inherit/set false)
--          9  no membership              r9_nopath
--          10 membership cycle           r9_c1 <-> r9_c2 (both t/t); table owned by r9_c2
-- Reset is the DRIVER's job (fresh throwaway cluster). Kept out of this file.
\set ON_ERROR_STOP on
\echo '=== r9-fixture: roles ==='
CREATE ROLE r9_a       NOLOGIN;   -- owner of the protected objects
CREATE ROLE r9_inh     NOLOGIN;   -- 1
CREATE ROLE r9_set     NOLOGIN;   -- 2
CREATE ROLE r9_both    NOLOGIN;   -- 3
CREATE ROLE r9_none    NOLOGIN;   -- 4 (NEG-OWN-9)
CREATE ROLE r9_s1      NOLOGIN;   -- 5 (2-hop SET-only, source)
CREATE ROLE r9_s2      NOLOGIN;   -- 5 (intermediate)
CREATE ROLE r9_i1      NOLOGIN;   -- 6 (2-hop INHERIT-only, source)
CREATE ROLE r9_i2      NOLOGIN;   -- 6 (intermediate)
CREATE ROLE r9_alt     NOLOGIN;   -- 7 (source of two alternative paths)
CREATE ROLE r9_b       NOLOGIN;   -- 7 (INHERIT path via intermediate)
CREATE ROLE r9_adm     NOLOGIN;   -- 8 (ADMIN-only)
CREATE ROLE r9_nopath  NOLOGIN;   -- 9 (no membership anywhere)
CREATE ROLE r9_c1      NOLOGIN;   -- 10 (cycle member)
CREATE ROLE r9_c2      NOLOGIN;   -- 10 (cycle member; owns an object)
\echo '=== r9-fixture: grants ==='
GRANT r9_a TO r9_inh  WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;   -- 1
GRANT r9_a TO r9_set  WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;   -- 2
GRANT r9_a TO r9_both WITH INHERIT TRUE,  SET TRUE,  ADMIN FALSE;   -- 3
GRANT r9_a TO r9_none WITH INHERIT FALSE, SET FALSE, ADMIN FALSE;   -- 4
GRANT r9_a TO r9_s2   WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;   -- 5 hop A: s2 -> a (SET)
GRANT r9_s2 TO r9_s1  WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;   -- 5 hop B: s1 -> s2 (SET)
GRANT r9_a TO r9_i2   WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;   -- 6 hop A: i2 -> a (INHERIT)
GRANT r9_i2 TO r9_i1  WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;   -- 6 hop B: i1 -> i2 (INHERIT)
GRANT r9_a TO r9_alt  WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;   -- 7 path 1: direct SET
GRANT r9_b TO r9_alt  WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;   -- 7 path 2 hop B: alt -> b (INHERIT)
GRANT r9_a TO r9_b    WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;   -- 7 path 2 hop A: b -> a (INHERIT)
GRANT r9_a TO r9_adm  WITH INHERIT FALSE, SET FALSE, ADMIN TRUE;    -- 8 (ADMIN-only)
GRANT r9_c2 TO r9_c1  WITH INHERIT TRUE,  SET TRUE,  ADMIN FALSE;   -- 10 c1 -> c2 (one edge)
-- NOTE (10): a literal role cycle (c2 -> c1) CANNOT be created in PostgreSQL —
-- the server rejects it at GRANT time ("role "r9_c1" is a member of role "r9_c2"");
-- proven at runtime in verification-runtime-pg16/17.txt. Infinite recursion through
-- membership cycles is therefore impossible by engine design; the path-based
-- cycle-breaking clause (WHERE NOT m.roleid = ANY (p.path)) is retained in V3/V9e
-- as defense-in-depth but is NOT exercisable against a real cycle on PG.
-- r9_c2 owns r9fix.t_cyc; from r9_c1 the object is reachable via one COMBINED edge.
\echo '=== r9-fixture: objects owned by r9_a ==='
CREATE SCHEMA r9fix AUTHORIZATION r9_a;
CREATE TABLE r9fix.t_r9 (i int);
ALTER TABLE r9fix.t_r9 OWNER TO r9_a;
CREATE FUNCTION r9fix.f_r9() RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT 1$$;
ALTER FUNCTION r9fix.f_r9() OWNER TO r9_a;
CREATE TYPE r9fix.ty_r9 AS ENUM ('a','b');
ALTER TYPE r9fix.ty_r9 OWNER TO r9_a;
\echo '=== r9-fixture: object owned by r9_c2 (cycle) ==='
CREATE TABLE r9fix.t_cyc (i int);
ALTER TABLE r9fix.t_cyc OWNER TO r9_c2;
\echo '=== r9-fixture: done ==='
