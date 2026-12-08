-- Apply as the owner of the existing ZeroHub listings schema. Grant its
-- dedicated runtime login SELECT, INSERT and UPDATE on the two new tables.
BEGIN;
CREATE TABLE zero_hub_listings.listing_activity (
  account_id text PRIMARY KEY CHECK (account_id ~ '^[1-9][0-9]{0,19}$'),
  changed_at timestamptz NOT NULL
);

CREATE TABLE zero_hub_listings.jam_promotions (
  source_key text PRIMARY KEY CHECK (source_key ~ '^jam-zero-[0-9a-f]{32}:[0-9a-f]{64}$'),
  account_id text NOT NULL CHECK (account_id ~ '^[1-9][0-9]{0,19}$'),
  eligible_at timestamptz NOT NULL,
  retry_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  done boolean NOT NULL DEFAULT false,
  applied boolean NOT NULL DEFAULT false,
  repository_id text CHECK (repository_id ~ '^[1-9][0-9]{0,19}$'),
  run_id bigint CHECK (run_id > 0),
  CHECK (NOT applied OR done),
  CHECK (done = (repository_id IS NOT NULL AND run_id IS NOT NULL))
);
CREATE INDEX jam_applied_by_account ON zero_hub_listings.jam_promotions
  (account_id, eligible_at, source_key COLLATE "C") WHERE applied;
CREATE INDEX jam_applied_by_run ON zero_hub_listings.jam_promotions
  (account_id, repository_id, run_id) WHERE applied;
COMMIT;
