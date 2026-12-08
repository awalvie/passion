-- +goose Up
-- Body weight on the day a run was done, typed only where a result needs it.
-- A result takes its own run's value, else the newest earlier run's.
ALTER TABLE run
    ADD COLUMN bodyweight_kg numeric(5,2) NULL CHECK (bodyweight_kg BETWEEN 20 AND 400);

-- +goose Down
ALTER TABLE run DROP COLUMN bodyweight_kg;
