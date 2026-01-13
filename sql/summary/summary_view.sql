-- 日累积视图
CREATE OR REPLACE VIEW v_daily_summary AS
SELECT worker_wechat,
       day,
       total_hours,
       total_points,
       updated_at
FROM   labor_daily_summary;

-- 周累积视图
CREATE OR REPLACE VIEW v_weekly_summary AS
SELECT worker_wechat,
       monday,
       monday + 6 AS sunday,
       total_hours,
       total_points,
       updated_at
FROM   labor_weekly_summary;