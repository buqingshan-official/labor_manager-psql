CREATE OR REPLACE VIEW v_labors AS
SELECT l.*, h.multiplier AS holiday_multiplier
FROM   labors l
LEFT   JOIN holidays h ON h.day = l.start_at::date
ORDER  BY l.start_at DESC;