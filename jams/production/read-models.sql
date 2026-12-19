-- Additive migration. Apply as the verified registry owner before the app.
-- The original writer ignores this column. Old writes invalidate its signature.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '5s';
SET LOCAL ROLE zerojams_production_owner;
ALTER TABLE zerojams_production_private.registry ADD COLUMN read_models jsonb;
GRANT UPDATE (read_models) ON zerojams_production_private.registry TO zerojams_production_runtime;
COMMIT;
