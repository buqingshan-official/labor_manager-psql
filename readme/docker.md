# Docker

This document explains how to build and run the project with Docker and Docker Compose.

Notes:
- The application listens on port `8888`.
- The app reads database connection host from the `DB_HOST` environment variable (defaults to `127.0.0.1`).
- The app keeps runtime files in `/app` inside the container; `config.json` and `uploads/` are mounted by `docker-compose.yml`.

Quick start (Docker Compose):

```bash
docker compose up --build
```

This starts a `postgres` service and the `app` service. The compose file sets `POSTGRES_PASSWORD` to `example_password` and exposes the app on `http://localhost:8888`.

After the services are up, open `http://localhost:8888/init` (or POST to `/init`) to supply the DB root password and DB username (for example `postgres`) so the app can initialize the `task_manager` database and write `config.json`.

If you prefer to run only the application image locally:

```bash
# Build the image
docker build -t labor_manager:local .

# Run with a local Postgres (adjust env vars as needed)
docker run -it --rm -p 8888:8888 \
	-e DB_HOST=host.docker.internal \
	-v $PWD/config.json:/app/config.json:rw \
	-v $PWD/uploads:/app/uploads:rw \
	labor_manager:local
```

Troubleshooting
- If your Postgres runs on a different host, set `DB_HOST` accordingly (e.g. `db` in docker-compose).
- The first run requires POST `/init` to populate `config.json` with `db_root_password` and `db_user_name`.


## allow shell user to docker
sudo usermod -aG docker $USER
// either log out and log back in, or:
newgrp docker
// verify without sudo:
docker ps

# 检查网络连接
测试是否能访问 Docker Hub
ping registry-1.docker.io
测试 443 端口
curl -v https://registry-1.docker.io/v2/

# 配置Docker镜像加速器
# 创建或编辑配置文件
sudo mkdir -p /etc/docker
sudo tee /etc/docker/daemon.json <<-'EOF'
{
  "registry-mirrors": [
    "https://docker.mirrors.ustc.edu.cn",
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com",
    "https://registry.docker-cn.com"
  ]
}
EOF

# 重启 Docker
sudo systemctl daemon-reload
sudo systemctl restart docker