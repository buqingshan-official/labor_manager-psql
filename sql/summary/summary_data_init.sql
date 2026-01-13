-- 1.1 日累积
INSERT INTO labor_daily_summary (worker_wechat, day, total_hours, total_points, updated_at)
SELECT worker_wechat,
       start_at::date AS day,
       ROUND( COALESCE(SUM( EXTRACT(EPOCH FROM (end_at - start_at) )/3600 ), 0)::numeric, 2) AS total_hours,
       ROUND( COALESCE(SUM( EXTRACT(EPOCH FROM (end_at - start_at) )/3600 * weight), 0)::numeric, 2) AS total_points,
       now()
FROM   labors
WHERE  is_overtime = false         -- 只统计正班
  AND  end_at IS NOT NULL          -- 排除未结束记录
GROUP  BY worker_wechat, start_at::date
ON CONFLICT (worker_wechat, day)
DO UPDATE SET
  total_hours  = EXCLUDED.total_hours,
  total_points = EXCLUDED.total_points,
  updated_at   = EXCLUDED.updated_at;

-- 1.2 周累积
INSERT INTO labor_weekly_summary (worker_wechat, monday, total_hours, total_points, updated_at)
SELECT worker_wechat,
       date_trunc('week', start_at::date)::date AS monday,
       ROUND( COALESCE(SUM( EXTRACT(EPOCH FROM (end_at - start_at) )/3600 ), 0)::numeric, 2) AS total_hours,
       ROUND( COALESCE(SUM( EXTRACT(EPOCH FROM (end_at - start_at) )/3600 * weight), 0)::numeric, 2) AS total_points,
       now()
FROM   labors
WHERE  is_overtime = false
  AND  end_at IS NOT NULL
GROUP  BY worker_wechat, date_trunc('week', start_at::date)
ON CONFLICT (worker_wechat, monday)
DO UPDATE SET
  total_hours  = EXCLUDED.total_hours,
  total_points = EXCLUDED.total_points,
  updated_at   = EXCLUDED.updated_at;