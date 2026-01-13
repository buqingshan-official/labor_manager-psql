# create shell user
sudo useradd -m -s /bin/bash your_name
sudo passwd your_name
sudo usermod -aG sudo your_name
su your_name

# in new shell:
sudo chown -R $(whoami) /home/your_name/labor_manager-psql
sudo chmod -R 755 /home/your_name/labor_manager-psql


# solve data path not exist
`Can't open PID file '/var/lib/postgres/data-17/postmaster.pid'`
sudo pkill -9 postgres
sudo mkdir -p /run/postgresql
sudo chown postgres:postgres /run/postgresql
sudo -u postgres /usr/lib/postgresql-17/bin/postgres -D /var/lib/postgresql/17/data-17 &

# create psql user
psql -h 127.0.0.1 -U postgres
create role your_name;
alter database task_manager owner to your_name;
// need to grant login permission
ALTER ROLE your_name LOGIN;
ALTER USER your_name WITH PASSWORD 'your_password';
ALTER USER your_name CREATEDB;
alter user your_name SUPERUSER;