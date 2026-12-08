-- +goose Up
-- Counts the changes to a run's body, so a copy that is behind cannot
-- overwrite a newer one.
ALTER TABLE run ADD COLUMN revision integer NOT NULL DEFAULT 0;

-- +goose Down
ALTER TABLE run DROP COLUMN revision;
