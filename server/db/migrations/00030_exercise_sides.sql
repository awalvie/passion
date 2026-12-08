-- +goose Up
-- How a timed exercise treats its two sides: none, sequential (all the reps
-- of one side, then the other) or alternate (a rep each side in turn).
ALTER TABLE exercise
    ADD COLUMN sides text NOT NULL DEFAULT 'none' CHECK (sides IN ('none', 'sequential', 'alternate')),
    ADD COLUMN side_switch_seconds integer NULL;
UPDATE exercise SET sides = 'sequential' WHERE per_side;
ALTER TABLE exercise DROP COLUMN per_side;

-- Steps copied into session, run and cycle bodies carry the same keys.
UPDATE session_template SET body = replace(replace(body::text, '"per_side": true', '"sides": "sequential"'), '"per_side": false', '"sides": "none"')::jsonb WHERE body::text LIKE '%"per_side"%';
UPDATE run SET body = replace(replace(body::text, '"per_side": true', '"sides": "sequential"'), '"per_side": false', '"sides": "none"')::jsonb WHERE body::text LIKE '%"per_side"%';
UPDATE run SET plan = replace(replace(plan::text, '"per_side": true', '"sides": "sequential"'), '"per_side": false', '"sides": "none"')::jsonb WHERE plan::text LIKE '%"per_side"%';
UPDATE cycle SET body = replace(replace(body::text, '"per_side": true', '"sides": "sequential"'), '"per_side": false', '"sides": "none"')::jsonb WHERE body::text LIKE '%"per_side"%';

-- +goose Down
ALTER TABLE exercise ADD COLUMN per_side boolean NOT NULL DEFAULT false;
UPDATE exercise SET per_side = sides <> 'none';
ALTER TABLE exercise DROP COLUMN sides, DROP COLUMN side_switch_seconds;
UPDATE session_template SET body = replace(replace(body::text, '"sides": "none"', '"per_side": false'), '"sides": "sequential"', '"per_side": true')::jsonb;
UPDATE run SET body = replace(replace(body::text, '"sides": "none"', '"per_side": false'), '"sides": "sequential"', '"per_side": true')::jsonb;
UPDATE cycle SET body = replace(replace(body::text, '"sides": "none"', '"per_side": false'), '"sides": "sequential"', '"per_side": true')::jsonb;
