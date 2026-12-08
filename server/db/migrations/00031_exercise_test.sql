-- +goose Up
-- A test is an exercise whose result is followed over time. The value is the
-- metric: load (the heaviest valid set, against body weight) or reps (the most
-- reps in one set). NULL is an exercise that is not a test.
ALTER TABLE exercise
    ADD COLUMN test text NULL CHECK (test IN ('load', 'reps'));

-- +goose Down
ALTER TABLE exercise DROP COLUMN test;
