-- 查看插入前的记录数
SELECT COUNT(*) as "插入前labors记录数" FROM labors;
SELECT COUNT(*) as "temp_labors记录数" FROM temp_labors;

-- 插入所有记录
INSERT INTO labors (
    id, name, worker_wechat, start_at, end_at, 
    weight, points, created_at, updated_at,
    hours, is_overtime, overtime_type, content
)
SELECT 
    id,
    name,
    worker_wechat,
    start_at,
    end_at,
    weight,
    points,
    COALESCE(created_at, NOW()),
    COALESCE(updated_at, NOW()),
    hours,
    is_overtime,
    overtime_type,
    COALESCE(content, name)
FROM temp_labors;

-- 查看插入后的记录数
SELECT COUNT(*) as "插入后labors记录数" FROM labors;

-- 验证插入的数据
SELECT 
    COUNT(*) as "成功插入记录数",
    MIN(id) as "最小插入ID",
    MAX(id) as "最大插入ID"
FROM labors 
WHERE id IN (SELECT id FROM temp_labors);
