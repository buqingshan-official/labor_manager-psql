mysql -> postgreSQL


PostgreSQL 的占位符用 $1, $2, $3 …，而不是 ?。
把 SQL 语句里所有问号按出现顺序换成数字即可

取当前数据库名用 
psql:current_database()
mysql:database()

psql:模式名 table_schema 默认为 public

mysql:sql语句字段名有引号
psql:sql语句字段名无引号

# 导入方式
mysql:source ./xxx.sql
psql:
	\i ./data/users.sql
	psql -U postgres -d task_manager -f ./data/users.sql


# 迁移工具 pgloader
sudo apt update && sudo apt install pgloader
createdb -U your_db_user_name task_manager
script:
```
LOAD DATABASE
     FROM mysql://root:your_password@127.0.0.1/task_manager
     INTO postgresql://your_db_user_name:your_password@127.0.0.1/task_manager

 WITH include drop, create tables, create indexes,
      workers = 8, batch rows = 25000,
      prefetch rows = 10000, reset sequences;

-- 可选：只迁部分表
--  INCLUDING ONLY TABLE NAMES MATCHING 'users', 'labors'
;
```
pgloader migrate.load
psql -c "SELECT relname, n_tup_ins FROM pg_stat_user_tables ORDER BY 1;"

## 编译pgloader
sudo apt update && sudo apt install sbcl
git clone https://github.com/dimitri/pgloader.git
cd pgloader
make pgloader
sudo cp build/bin/pgloader /usr/local/bin/
## 迁移问题
1. 可以创建mysql本地用户xxx，而不用root访问