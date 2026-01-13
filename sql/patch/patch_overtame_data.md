之前误删除了名称包含加班但并不是加班补偿的劳动记录，
所以要从mysql数据补录。



创建临时迁移表 psql>
`create table temp_labors (like labors);`

从mysql移植数据到psql shell>
`./import_overtame.sh`

转移临时数据 psql>
`\i insert_tmp_to_labors.sql`

查看补录的内容 psql>
`select * from labors where name like '%加班%' and is_overtime = false;`

