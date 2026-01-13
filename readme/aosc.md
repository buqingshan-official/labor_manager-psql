18  sudo -u postgres /usr/lib/postgresql-17/bin/postgres -D /var/lib/postgresql/data -k /tmp &
   19  ls
   20  sudo psql -h /tmp -U postgres -c "CREATE USER your_name; CREATE DATABASE your_name OWNER your_name;"
   21  psql -h /tmp -U your_name -d your_name
   22  psql -h 127.0.0.1 -U $(whoami) postgres
   23  sudo netstat -tlnp | grep :5432
   24  sudo netstat -xlnp | grep postgres
   25  psql -h 127.0.0.1 -U $(whoami) postgres
   26  sudo kill -HUP 54053
   27  sudo lsof -i :5432
   28  psql -h 127.0.0.1
   29  psql -h 127.0.0.1 -u postgres
   30  psql -h 127.0.0.1 -U postgres
   31  psql -h 127.0.0.1
   32  psql -h 127.0.0.1 -d task_manager
   33  ls
