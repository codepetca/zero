-- Apply before deploying the display-name management code, using the database owner.
BEGIN;
ALTER TABLE zero_hub_listings.projects
  ADD COLUMN display_title text CHECK (char_length(display_title) BETWEEN 1 AND 100);
COMMIT;
