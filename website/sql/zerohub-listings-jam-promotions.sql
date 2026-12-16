-- Apply as the owner of the existing ZeroHub listings schema. Grant its
-- dedicated runtime login SELECT, INSERT and UPDATE on the new journal table.
BEGIN;
ALTER TABLE zero_hub_listings.projects
  ADD COLUMN owner_changed_at timestamptz,
  ADD COLUMN jam_release_key text CHECK (jam_release_key ~ '^jam-zero-[0-9a-f]{32}:[0-9a-f]{64}$');
CREATE INDEX listing_owner_changes ON zero_hub_listings.projects
  (account_id, owner_changed_at) WHERE owner_changed_at IS NOT NULL;

CREATE FUNCTION zero_hub_listings.record_owner_listing_change() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
  IF current_setting('zero_hub_listings.jam_promotion', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.listed_order IS NOT NULL THEN NEW.owner_changed_at := clock_timestamp(); END IF;
  ELSIF NEW.listed_order IS DISTINCT FROM OLD.listed_order
     OR NEW.queue_position IS DISTINCT FROM OLD.queue_position
     OR NEW.protected IS DISTINCT FROM OLD.protected
     OR (NEW.jam_release_key IS NULL AND OLD.jam_release_key IS NOT NULL)
     OR (NEW.listed_order IS NOT NULL AND (
       NEW.run_id IS DISTINCT FROM OLD.run_id OR NEW.source_commit IS DISTINCT FROM OLD.source_commit
       OR NEW.repository_url IS DISTINCT FROM OLD.repository_url OR NEW.pages_url IS DISTINCT FROM OLD.pages_url
     )) THEN
    NEW.owner_changed_at := clock_timestamp();
    IF (NEW.listed_order IS NOT NULL AND NEW.listed_order IS DISTINCT FROM OLD.listed_order)
       OR NEW.run_id IS DISTINCT FROM OLD.run_id
       OR NEW.source_commit IS DISTINCT FROM OLD.source_commit
       OR NEW.repository_url IS DISTINCT FROM OLD.repository_url
       OR NEW.pages_url IS DISTINCT FROM OLD.pages_url THEN
      NEW.jam_release_key := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER record_owner_listing_change BEFORE INSERT OR UPDATE
  ON zero_hub_listings.projects FOR EACH ROW
  EXECUTE FUNCTION zero_hub_listings.record_owner_listing_change();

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
