-- 部署日加班逻辑更改
-- 运行此脚本以应用新的日加班计算逻辑

-- 1. 更新函数
\i sql/overtime/overtime_function.sql

-- 2. 更新触发器
\i sql/overtime/overtime_trg.sql

-- 3. 更新数据初始化脚本（如果需要重新初始化）
\i sql/overtime/overtime_data_init.sql

-- 验证更改
SELECT '新日加班函数已部署' as status;

-- 示例测试（需要实际数据）
-- SELECT * FROM f_day_overtime_from_summary('2025-12-25', 'test_user');