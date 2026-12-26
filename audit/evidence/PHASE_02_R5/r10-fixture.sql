-- r10-fixture.sql — PHASE_02_R10 (2026-12-25)
-- ISOLATED LOCAL DRILL-LIKE FIXTURE ONLY. Never runs on Production/Supabase/Staging.
-- Targets: a throwaway initdb'd local cluster (PG16.16 or PG17.12), unix socket only.
-- Purpose: R10 — precise V3 ADMIN OPTION semantics. PG16 source: acl.c
--   has_admin_privs_of_role() (GRANT/REVOKE authorization: traverses only
--   inherit_option=true edges; the edge INTO the target role needs admin_option=true)
--   is_admin_of_role() (ALTER/DROP/RENAME authorization: traverses ALL edges;
--   target edge needs admin_option=true) + CREATEROLE attribute.
--   member_can_set_role() (SET ROLE: all-set chain). has_privs_of_role()
--   (INHERIT: all-inherit chain). SET option plays no role in ADMIN checks.
-- Scenarios (objects owned by r10_a where noted):
--   A   (1 hop) U->A ADMIN T INH F SET F;  A->B ADMIN F INH F SET F
--   A'  (1 hop + admin edge into target with inheritable prefix)
--       U'->A' ADMIN T INH T SET F;  A'->B' ADMIN T INH F SET F
--       (exercises the traversal rule: prefix edge inheritable => admin of B')
--   A'' (control) U''->A'' ADMIN T INH F;  A''->B'' ADMIN T INH F
--       (prefix edge NOT inheritable => admin on B'' must NOT be granted)
--   B   (direct ADMIN) U->R ADMIN T INH F SET F                (B == direct grant)
--   C   multi-hop INHERIT-only chain  C_U -> C_I2 -> C_A
--   D   multi-hop SET-only chain      D_U -> D_S2 -> D_A
--   E   alternative paths             E_U -(INHERIT)-> E_A     AND
--       E_U -(INHERIT false, SET true)-> E_S2 -(INHERIT false, SET true)-> E_A
--       (path diversity / paths_found aggregation)
--   F   both-disabled (NEG-OWN-9)     F_U -> F_A INH F SET F ADMIN F
--   G   ADMIN deep in a chain ending SET-true (regression guard for R8-F2 shape)
--       G_U -> G_A SET T INH F;  G_A -> G_B ADMIN T INH F SET F
--       (admin edge not into the destination of the scanned path set;
--        destination G_B: prefix = SET-true edge with inherit=FALSE =>
--        via_admin_grant must be FALSE; via_admin_ddl must be TRUE
--        (admin on the edge directly into G_B); via_inherit FALSE; via_set FALSE)
--   H   ADMIN into destination with inheritable prefix AND non-inheritable prefix:
--       H1_U -> H1_A INH T SET F ADMIN F;  H1_A -> H1_A2 INH T SET F ADMIN T
--       => via_admin_grant TRUE for destination H1_A2
--       H2_U -> H2_A INH F SET F ADMIN F;  H2_A -> H2_A2 INH T SET F ADMIN T
--       => via_admin_grant FALSE for destination H2_A2 (prefix broken),
--          via_admin_ddl TRUE
-- Reset is the DRIVER's job (fresh throwaway cluster). Kept out of this file.
\set ON_ERROR_STOP on
\echo '=== r10-fixture: roles ==='
CREATE ROLE r10_u  NOLOGIN; CREATE ROLE r10_a  NOLOGIN; CREATE ROLE r10_b  NOLOGIN;   -- A
CREATE ROLE r10u1  NOLOGIN; CREATE ROLE r10a1  NOLOGIN; CREATE ROLE r10b1  NOLOGIN;   -- A'
CREATE ROLE r10u2  NOLOGIN; CREATE ROLE r10a2  NOLOGIN; CREATE ROLE r10b2  NOLOGIN;   -- A''
CREATE ROLE r10b   NOLOGIN;                                                              -- B-target (direct)
CREATE ROLE r10bu  NOLOGIN;                                                              -- B source
CREATE ROLE r10cu  NOLOGIN; CREATE ROLE r10ci2 NOLOGIN; CREATE ROLE r10ca  NOLOGIN;    -- C
CREATE ROLE r10du  NOLOGIN; CREATE ROLE r10ds2 NOLOGIN; CREATE ROLE r10da  NOLOGIN;    -- D
CREATE ROLE r10eu  NOLOGIN; CREATE ROLE r10es2 NOLOGIN; CREATE ROLE r10ea  NOLOGIN;    -- E
CREATE ROLE r10fu  NOLOGIN; CREATE ROLE r10fa  NOLOGIN;                                 -- F (NEG-OWN-9)
CREATE ROLE r10gu  NOLOGIN; CREATE ROLE r10ga  NOLOGIN; CREATE ROLE r10gb  NOLOGIN;    -- G
CREATE ROLE r10h1u NOLOGIN; CREATE ROLE r10h1a NOLOGIN; CREATE ROLE r10h1t NOLOGIN;    -- H1
CREATE ROLE r10h2u NOLOGIN; CREATE ROLE r10h2a NOLOGIN; CREATE ROLE r10h2t NOLOGIN;    -- H2
\echo '=== r10-fixture: grants ==='
GRANT r10_a  TO r10_u  WITH INHERIT FALSE, SET FALSE, ADMIN TRUE;   -- A hop A
GRANT r10_b  TO r10_a  WITH INHERIT FALSE, SET FALSE, ADMIN FALSE;  -- A hop B
GRANT r10a1  TO r10u1  WITH INHERIT TRUE,  SET FALSE, ADMIN TRUE;   -- A' hop A (inheritable prefix)
GRANT r10b1  TO r10a1  WITH INHERIT FALSE, SET FALSE, ADMIN TRUE;   -- A' hop B (admin into target)
GRANT r10a2  TO r10u2  WITH INHERIT FALSE, SET FALSE, ADMIN TRUE;   -- A'' hop A (prefix NOT inheritable)
GRANT r10b2  TO r10a2  WITH INHERIT FALSE, SET FALSE, ADMIN TRUE;   -- A'' hop B (admin into target)
GRANT r10b   TO r10bu  WITH INHERIT FALSE, SET FALSE, ADMIN TRUE;   -- B direct ADMIN
GRANT r10ca  TO r10ci2 WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;  -- C hop A
GRANT r10ci2 TO r10cu  WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;  -- C hop B
GRANT r10da  TO r10ds2 WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;  -- D hop A
GRANT r10ds2 TO r10du  WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;  -- D hop B
GRANT r10ea  TO r10eu  WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;  -- E path 1 (direct INHERIT)
GRANT r10es2 TO r10eu  WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;  -- E path 2 hop B (SET)
GRANT r10ea  TO r10es2 WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;  -- E path 2 hop A (SET)
GRANT r10fa  TO r10fu  WITH INHERIT FALSE, SET FALSE, ADMIN FALSE;  -- F (NEG-OWN-9)
GRANT r10ga  TO r10gu  WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;  -- G hop A (SET only)
GRANT r10gb  TO r10ga  WITH INHERIT FALSE, SET FALSE, ADMIN TRUE;   -- G hop B (ADMIN into G destination)
GRANT r10h1a TO r10h1u WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;  -- H1 hop A
GRANT r10h1t TO r10h1a WITH INHERIT TRUE,  SET FALSE, ADMIN TRUE;   -- H1 hop B (grant-effective row)
GRANT r10h2a TO r10h2u WITH INHERIT FALSE, SET FALSE, ADMIN FALSE;  -- H2 hop A (prefix broken)
GRANT r10h2t TO r10h2a WITH INHERIT TRUE,  SET FALSE, ADMIN TRUE;   -- H2 hop B (admin into destination)
\echo '=== r10-fixture: objects (ownership) ==='
CREATE SCHEMA r10fix AUTHORIZATION r10_a;
CREATE TABLE r10fix.t_r10 (i int);
ALTER TABLE r10fix.t_r10 OWNER TO r10_a;
CREATE FUNCTION r10fix.f_r10() RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT 1$$;
ALTER FUNCTION r10fix.f_r10() OWNER TO r10_a;
\echo '=== r10-fixture: engine probes role ==='
CREATE ROLE r10grant NOLOGIN;                                        -- probe-only target (engine checks)
\echo '=== r10-fixture: done ==='
-- ================= R10.1 (2026-12-26): superuser semantics + DDL-ADMIN (SUP-01..05, P10..P18) =================
-- Pre-registered expectations: r101-EXPECTED.txt (written before execution).
-- Ground truth (Owner 2026-12-26): has_admin_privs_of_role / is_admin_of_role return true
-- for a SUPERUSER source without any ADMIN OPTION chain. V3 must reflect this on reported rows.
\echo '=== r10.1-fixture: roles ==='
CREATE ROLE r101_su   SUPERUSER NOLOGIN;                    -- SUP-01/02 superuser source
CREATE ROLE r101_h1   NOLOGIN;                               -- SUP-02 mid hop
CREATE ROLE r101_esu  NOLOGIN CREATEROLE;                   -- SUP-03/04 non-super, CREATEROLE
CREATE ROLE r101_ds   NOLOGIN;                               -- SUP-04 mid (SET-usable, non-inheritable prefix)
CREATE ROLE r101_ddl  NOLOGIN CREATEROLE;                   -- E3 non-super CREATEROLE, multi-hop admin DDL
CREATE ROLE r101_dl1  NOLOGIN;                               -- E3 mid hop
CREATE ROLE t101a     NOLOGIN;                               -- SUP-01 target
CREATE ROLE t101b     NOLOGIN;                               -- SUP-02 target
CREATE ROLE t101c     NOLOGIN;                               -- SUP-03 target
CREATE ROLE t101d     NOLOGIN;                               -- SUP-04 target
CREATE ROLE r101_dlt  NOLOGIN;                               -- E3 target (admin edge into target)
CREATE ROLE r101_dlt2 NOLOGIN;                               -- E3 control (NO admin anywhere)
CREATE ROLE r101_dlt4 NOLOGIN;                               -- E3 target for the NOCREATEROLE control
CREATE ROLE r101_nocre NOLOGIN NOCREATEROLE;                 -- E3 control: ADMIN edge but NO CREATEROLE
\echo '=== r10.1-fixture: grants ==='
GRANT t101a  TO r101_su   WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;  -- SUP-01 (no ADMIN anywhere; usable path)
GRANT r101_h1 TO r101_su  WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;  -- SUP-02 hop A (inheritable)
GRANT t101b  TO r101_h1   WITH INHERIT TRUE,  SET FALSE, ADMIN FALSE;  -- SUP-02 hop B (inheritable)
GRANT t101c  TO r101_esu  WITH INHERIT TRUE,  SET FALSE, ADMIN TRUE;   -- SUP-03 direct ADMIN, inheritable prefix
GRANT r101_ds TO r101_esu WITH INHERIT FALSE, SET TRUE,  ADMIN FALSE;  -- SUP-04 hop A (prefix NOT inheritable; SET-usable)
GRANT t101d  TO r101_ds   WITH INHERIT FALSE, SET FALSE, ADMIN TRUE;   -- SUP-04 edge INTO target (ADMIN)
GRANT r101_dl1 TO r101_ddl WITH INHERIT FALSE, SET FALSE, ADMIN FALSE; -- E3 hop A (prefix broken on purpose)
GRANT r101_dlt TO r101_dl1 WITH INHERIT FALSE, SET FALSE, ADMIN TRUE;  -- E3 edge INTO target (ADMIN)
GRANT r101_dlt2 TO r101_ddl WITH INHERIT FALSE, SET FALSE, ADMIN FALSE; -- E3 control: direct, no ADMIN
GRANT r101_dlt4 TO r101_nocre WITH INHERIT TRUE, SET TRUE, ADMIN TRUE;  -- E3: ADMIN edge but NOCREATEROLE
\echo '=== r10.1-fixture: done ==='
