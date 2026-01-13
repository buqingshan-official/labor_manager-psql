-- 刷新指定人+日
CREATE OR REPLACE FUNCTION f_refresh_daily(p_day date, p_wechat text)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO labor_daily_summary AS s
    SELECT worker_wechat,
           p_day,
           COALESCE(SUM(hours),0),
           COALESCE(SUM(points),0),
           now()
    FROM   labors
    WHERE  worker_wechat = p_wechat
      AND  is_overtime = false          -- 只统计“正班”
      AND  start_at::date = p_day
    GROUP  BY worker_wechat
  ON CONFLICT (worker_wechat, day)
    DO UPDATE SET
      total_hours  = EXCLUDED.total_hours,
      total_points = EXCLUDED.total_points,
      updated_at   = EXCLUDED.updated_at;
$$;

-- 刷新指定人+周（周一）
CREATE OR REPLACE FUNCTION f_refresh_weekly(p_monday date, p_wechat text)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO labor_weekly_summary AS s
    SELECT worker_wechat,
           p_monday,
           COALESCE(SUM(hours),0),
           COALESCE(SUM(points),0),
           now()
    FROM   labors
    WHERE  worker_wechat = p_wechat
      AND  is_overtime = false
      AND  start_at >= p_monday
      AND  start_at <  p_monday + 7
    GROUP  BY worker_wechat
  ON CONFLICT (worker_wechat, monday)
    DO UPDATE SET
      total_hours  = EXCLUDED.total_hours,
      total_points = EXCLUDED.total_points,
      updated_at   = EXCLUDED.updated_at;
$$;