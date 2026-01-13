
# 配置数据库
## 安装数据库服务程序
MariaDB or mysql
systemctl [status|start] [mysql|mysqld]
mysql --help #test

## 配置账户密码
### 登录 MariaDB
sudo mysql
### 配置登录密码
方案1:
ALTER USER 'root'@'localhost'
  IDENTIFIED WITH mysql_native_password
  BY "your_password";
FLUSH PRIVILEGES;
方案2：
SET PASSWORD FOR 'root'@'localhost' = PASSWORD('your_password');
### 测试
mysql -uroot -p #test

## 创建库
create database xxx;
drop database xxx;
show databases;
use xxx;

## 创建表
show tables;
drop table xxx;
desc xxx;

## 加载数据
source ./xxx.sql;
select * from xxx;



## 检测认证插件
/etc/mysql/my.conf
in [mysqld] section add
`default-authentication-plugin=mysql_native_password`
systemctl restart mysql
>
`ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY 'your_password';`

SELECT user,host,plugin FROM mysql.user WHERE user='root';
+------+-----------+-----------------------+
| user | host      | plugin                |
+------+-----------+-----------------------+
| root | localhost | mysql_native_password |
+------+-----------+-----------------------+


## 加班误删数据补录
SELECT l.*  FROM labors l WHERE l.worker_wechat = '18337175194'    AND l.name LIKE '%加班%';

