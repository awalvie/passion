-- +goose Up
-- The share of the newest max hang test, as total load, that a timed exercise
-- hangs with. NULL is no target.
ALTER TABLE exercise
    ADD COLUMN target_pct smallint NULL CHECK (target_pct BETWEEN 1 AND 150);

-- +goose Down
ALTER TABLE exercise DROP COLUMN target_pct;
