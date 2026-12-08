-- +goose Up
-- A short name for a climb, to tell it apart in a gym: "green, door wall".
ALTER TABLE climb
    ADD COLUMN label text NULL CHECK (char_length(label) BETWEEN 1 AND 40);

-- +goose Down
ALTER TABLE climb DROP COLUMN label;
