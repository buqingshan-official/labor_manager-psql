-- 测试新日加班逻辑
-- 清理旧数据
DELETE FROM labors WHERE worker_wechat='17674521636';

-- 插入测试数据：9小时 = 4小时 + 5小时
INSERT INTO labors(name,worker_wechat,start_at,end_at,hours,weight,points,is_overtime)
VALUES
  ('测试1','17674521636','2025-12-25 08:00','2025-12-25 12:00',4,1,4,false),
  ('测试2','17674521636','2025-12-25 13:00','2025-12-25 18:00',5,1,5,false);

-- 刷新累积表
SELECT f_refresh_daily('2025-12-25', '17674521636');

-- 查看累积结果
SELECT * FROM labor_daily_summary WHERE worker_wechat='17674521636' AND day='2025-12-25';

-- 测试日加班函数
SELECT * FROM f_day_overtime_from_summary('2025-12-25', '17674521636');

-- 预期结果：
-- 超过7小时的部分：记录2的2小时工分 = 5 * (2/5) = 2分
-- 补偿工分 = 2 * 1.5 = 3分