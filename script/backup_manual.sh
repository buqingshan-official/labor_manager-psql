#!/bin/bash

# 手动备份 task_manager 数据库
# 使用 pg_dump 导出数据库到 SQL 文件

DB_HOST="127.0.0.1"
DB_PORT="5432"
DB_NAME="task_manager"
DB_USER="your_name"
DB_PASS="your_password"

# 设置 PGPASSWORD 环境变量以避免密码提示
export PGPASSWORD="$DB_PASS"

BACKUP_DIR="./data"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/backup_${TIMESTAMP}.sql"

# 确保备份目录存在
mkdir -p "$BACKUP_DIR"

# 执行备份
pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$BACKUP_FILE"

if [ $? -eq 0 ]; then
    echo "备份成功: $BACKUP_FILE"
else
    echo "备份失败"
    exit 1
fi