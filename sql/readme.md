
先把日/周累积表刷到最新，再用累积表里的数字去生成日加班、周加班记录。

1. 把 日加班、周加班 的计算逻辑改成 只读累积表；
2. 把触发器顺序调成 先刷新累积表 → 再刷新加班记录；
3. 所有动作仍在 同一条触发器事务里，保证 原子、一致。

# 部署流程：
## migrate mysql to psql
## alter labors
\i ./sql/labor_alter_table.sql
## auto summary
\i ./sql/summary/summary_create_table.sql
\i ./sql/summary/summary_data_init.sql
\i ./sql/summary/summary_function.sql
\i ./sql/summary/summary_trg.sql
\i ./sql/summary/summary_view.sql
## auto overtime
\i ./sql/overtime/overtime_alter_table.sql
\i ./sql/overtime/overtime_function.sql
\i ./sql/overtime/overtime_data_init.sql
\i ./sql/overtime/overtime_trg.sql
\i ./sql/overtime/overtime_view.sql
## image table
\i ./sql/image/image_create_table.sql
\i ./sql/image/image_alter_table.sql
## backup function
\i ./sql/backup/backup_function.sql

# 用户权限
$ su root
# su postgres
$ psql -d task_manager -c "GRANT CREATE ON SCHEMA public TO your_db_user_name;"
$ ALTER USER your_db_user_name SUPERUSER;
