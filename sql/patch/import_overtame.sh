#!/bin/bash
# 文件名: import_overtame_fixed.sh

MYSQL_USER="root"
MYSQL_PASS="your_password"
MYSQL_DB="task_manager"
PG_USER="your_name"
PG_PASS="your_password"
PG_DB="task_manager"
CSV_FILE="patch_overtame_data.csv"

echo "=== 导出加班数据（处理NOT NULL约束）==="

# 导出数据
mysql -u$MYSQL_USER -p$MYSQL_PASS $MYSQL_DB -e "
SELECT
    id,
    name,
    worker_wechat,
    DATE_FORMAT(start_at, '%Y-%m-%d %H:%i:%s') as start_at,
    DATE_FORMAT(end_at, '%Y-%m-%d %H:%i:%s') as end_at,
    weight,
    points,
    DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') as created_at,
    DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') as updated_at,
    'false' as is_overtime,      -- 添加 is_overtime 字段，值为 false
    '0' as overtime_type         -- 添加 overtime_type 字段，值为 0
FROM labors
WHERE name LIKE '%加班%'
ORDER BY id
" | sed 's/\t/,/g' > "$CSV_FILE"

echo "导出完成: $CSV_FILE"
echo -e "\nCSV文件前2行:"
head -n 2 "$CSV_FILE"

# 导入到 PostgreSQL
echo -e "\n导入到 PostgreSQL..."
PGPASSWORD=$PG_PASS psql -U $PG_USER -d $PG_DB -c "TRUNCATE TABLE temp_labors;"

PGPASSWORD=$PG_PASS psql -U $PG_USER -d $PG_DB -c "\copy temp_labors(id, name, worker_wechat, start_at, end_at, weight, points, created_at, updated_at, is_overtime, overtime_type) FROM '$CSV_FILE' WITH (FORMAT csv, HEADER true, DELIMITER ',', NULL 'NULL');"

# 更新其他字段
PGPASSWORD=$PG_PASS psql -U $PG_USER -d $PG_DB << 'EOF'
-- 更新 hours 字段为 0
UPDATE temp_labors SET hours = 0 WHERE hours IS NULL;

-- 更新 content 字段
UPDATE temp_labors SET content = COALESCE(content, name) WHERE content IS NULL OR content = '';

SELECT '成功导入 ' || COUNT(*) || ' 条记录' FROM temp_labors;

-- 显示数据
SELECT id, name, worker_wechat, is_overtime, overtime_type, hours 
FROM temp_labors 
LIMIT 5;
EOF
