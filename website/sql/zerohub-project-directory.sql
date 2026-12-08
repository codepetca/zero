-- Apply to the listings database as its owner. Grant SELECT, INSERT, UPDATE
-- and DELETE on this table and USAGE on its sequence to the existing
-- restricted listings runtime role.
BEGIN;
CREATE SEQUENCE zero_hub_listings.project_directory_check;
CREATE TABLE zero_hub_listings.project_directory (
  key text PRIMARY KEY CHECK (key ~ '^[0-9a-f]{64}$'),
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  generation bigint NOT NULL CHECK (generation > 0),
  checked_at timestamptz NOT NULL,
  projection jsonb NOT NULL
);
CREATE INDEX project_directory_checked_at ON zero_hub_listings.project_directory (checked_at);
CREATE INDEX project_directory_listed_repository ON zero_hub_listings.projects (repository_id, listed_order)
  WHERE listed_order IS NOT NULL;
COMMIT;
