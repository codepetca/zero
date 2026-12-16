-- Apply as database owner. Grant only USAGE on this schema and SELECT, INSERT,
-- UPDATE on observations and cursors, and DELETE on observations to a dedicated runtime role; do not grant CREATE.
BEGIN;
CREATE SCHEMA zero_play_health;
REVOKE ALL ON SCHEMA zero_play_health FROM PUBLIC;
CREATE TABLE zero_play_health.observations (
  ref text PRIMARY KEY CHECK (char_length(ref) BETWEEN 1 AND 512),
  status text CHECK (status IN ('reachable','unreachable','unknown')),
  started_at timestamptz,
  evidence_started_at timestamptz,
  checked_at timestamptz,
  last_seen_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  next_due timestamptz NOT NULL DEFAULT '-infinity',
  lease_id uuid,
  lease_until timestamptz,
  CHECK ((status IS NULL AND started_at IS NULL AND checked_at IS NULL) OR
         (status IS NOT NULL AND started_at IS NOT NULL AND checked_at IS NOT NULL)),
  CHECK ((status IN ('reachable','unreachable')) = (evidence_started_at IS NOT NULL) OR status IS NULL),
  CHECK ((lease_id IS NULL) = (lease_until IS NULL))
);
CREATE TABLE zero_play_health.cursors (lane text PRIMARY KEY, position text);
CREATE INDEX play_health_due ON zero_play_health.observations (next_due, ref);
COMMIT;
