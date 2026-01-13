# 备份模块

## 概述
提供两种备份方式：
1. **数据库内部备份**：通过 `backup_data()` 函数将数据复制到 `task_manager_back` 数据库
2. **文件备份**：通过 `pg_dump` 导出 SQL 文件

## 文件列表
- `backup_function.sql`：定义备份函数
- `backup_test.sql`：测试备份函数

## 外部脚本
- `../../../script/backup_manual.sh`：手动文件备份脚本
- `../../../script/backup_auto.sh`：设置自动备份 cron job（每日凌晨2点调用备份函数）

## 使用方法
### 手动备份（数据库内部）
在 psql 中连接到 `task_manager` 数据库，执行：
```sql
SELECT backup_data();
```

### 手动备份（文件）
运行脚本：
```bash
./script/backup_manual.sh
```
备份文件将保存在 `./data/` 目录下，文件名包含时间戳。

### 设置自动备份
运行脚本：
```bash
./script/backup_auto.sh
```
这将添加 cron job，每日凌晨2点自动执行数据库内部备份。

## 注意事项
- 备份函数使用 `dblink` 扩展连接到 `task_manager_back` 数据库
- 确保数据库用户有相应权限
- 备份前会清空 `task_manager_back` 中的旧数据