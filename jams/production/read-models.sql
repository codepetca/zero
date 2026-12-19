-- Additive migration. Run as the verified Neon neondb_owner.
-- The original writer ignores this column. Old writes invalidate its signature.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '5s';
-- Match the original provisioner. Only this transaction may assume the
-- NOLOGIN owner. Leave the provider's ADMIN-only grant untouched.
GRANT zerojams_production_owner TO neondb_owner WITH SET TRUE, INHERIT FALSE;
SET LOCAL ROLE zerojams_production_owner;
ALTER TABLE zerojams_production_private.registry ADD COLUMN read_models jsonb;
GRANT UPDATE (read_models) ON zerojams_production_private.registry TO zerojams_production_runtime;
RESET ROLE;
REVOKE zerojams_production_owner FROM neondb_owner GRANTED BY neondb_owner;
COMMIT;
