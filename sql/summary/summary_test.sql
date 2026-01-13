-- 造数据
INSERT INTO labors(name,worker_wechat,start_at,end_at,hours,weight,points)
VALUES
  ('搬砖','u1','2025-12-25 08:00','2025-12-25 12:00',4,1,4),
  ('搬砖','u1','2025-12-25 13:00','2025-12-25 18:00',5,1,5);

-- 查日累积
SELECT * FROM v_daily_summary WHERE worker_wechat='u1' AND day='2025-12-25';
-- 结果：total_hours=9, total_points=9

-- 查周累积
SELECT * FROM v_weekly_summary WHERE worker_wechat='u1' AND monday='2025-12-23';
-- 结果：total_hours=9, total_points=9