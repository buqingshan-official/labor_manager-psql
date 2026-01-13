-- 日累积
CREATE TABLE labor_daily_summary (
  worker_wechat text,
  day          date,
  total_hours  numeric(8,2) DEFAULT 0,
  total_points numeric(8,2) DEFAULT 0,
  updated_at   timestamptz DEFAULT now(),
  PRIMARY KEY (worker_wechat, day)
);

-- 周累积（周一 ~ 周日）
CREATE TABLE labor_weekly_summary (
  worker_wechat text,
  monday        date,          -- 周一代号
  total_hours   numeric(8,2) DEFAULT 0,
  total_points  numeric(8,2) DEFAULT 0,
  updated_at    timestamptz DEFAULT now(),
  PRIMARY KEY (worker_wechat, monday)
);