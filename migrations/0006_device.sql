-- Kind of device a round was played on ('ipad', 'android-tablet', …; the list is DEVICES in worker/index.js).
-- NULL = rounds before this migration, or a client that does not say. No model, no browser, no user agent.
ALTER TABLE results ADD COLUMN device TEXT;
-- The visible part of the window in CSS px, '815x240' (width x height): what the layouts must fit.
ALTER TABLE results ADD COLUMN screen TEXT;
