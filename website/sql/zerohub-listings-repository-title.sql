-- Owner-applied prerequisite for adopting names from zerohub/project.json.
-- Rollout: apply this additive migration, deploy website readers/fences, then
-- release Desktop. Legacy rows retain display_title until explicit adoption.
-- Older website binaries can still read title. The trigger prevents their
-- legacy rename route from overwriting adopted repository-owned names.
-- Roll back website/Desktop independently; retain this column and trigger so
-- adopted titles remain fenced. Do not drop them during a binary rollback.
BEGIN;
ALTER TABLE zero_hub_listings.projects
  ADD COLUMN repository_title boolean NOT NULL DEFAULT false,
  ADD COLUMN repository_display_title text CHECK (char_length(repository_display_title) BETWEEN 1 AND 100),
  ADD CHECK (repository_title = (repository_display_title IS NOT NULL));
CREATE FUNCTION zero_hub_listings.protect_repository_title() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.repository_title AND NEW.display_title IS NOT NULL THEN
    RAISE EXCEPTION 'Change this project name in Zero, then publish again.';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.repository_title AND NOT NEW.repository_title THEN
    RAISE EXCEPTION 'Repository title adoption cannot be reverted by listing management.';
  END IF;
  IF NEW.repository_title THEN
    -- Keep rollback binaries' COALESCE(display_title,title) readers accurate,
    -- even when their legacy publisher sends the raw repository name.
    NEW.title := NEW.repository_display_title;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_repository_title BEFORE INSERT OR UPDATE ON zero_hub_listings.projects
FOR EACH ROW EXECUTE FUNCTION zero_hub_listings.protect_repository_title();
COMMIT;
