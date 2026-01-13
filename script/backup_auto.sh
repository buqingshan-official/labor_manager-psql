#!/bin/bash

# 设置自动备份 cron job
# 调用数据库备份函数，每日凌晨2点运行

DB_HOST="127.0.0.1"
DB_PORT="5432"
DB_NAME="task_manager"
DB_USER="your_name"
DB_PASS="your_password"

# 设置 PGPASSWORD
export PGPASSWORD="$DB_PASS"

# 每日凌晨2点运行备份函数 (分钟 小时 日 月 周)
CRON_JOB="0 2 * * * psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -c \"SELECT backup_data();\""

# 检查是否已存在相同的 cron job
EXISTING=$(crontab -l 2>/dev/null | grep -F "$CRON_JOB")

if [ -z "$EXISTING" ]; then
    # 添加到 crontab
    (crontab -l 2>/dev/null; echo "$CRON_JOB") | crontab -
    echo "自动备份已设置：每日凌晨2点运行备份"
else
    echo "自动备份已存在，无需重复设置"
fi