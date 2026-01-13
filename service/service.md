# 部署步骤
## 1. 复制服务文件到系统目录
sudo cp task_manager-psql.service /etc/systemd/system/
## 2. 重新加载systemd配置
sudo systemctl daemon-reload
## 3. 启用服务（开机自启）
sudo systemctl enable task_manager-psql.service
## 4. 启动服务
sudo systemctl start task_manager-psql.service
## 5. 检查服务状态
sudo systemctl status task_manager-psql.service
## 6. 查看日志
sudo journalctl -u task_manager-psql.service -f

# 管理命令
## 重启服务
sudo systemctl restart task_manager-psql.service
## 停止服务
sudo systemctl stop task_manager-psql.service
## 查看实时日志
sudo journalctl -u task_manager-psql.service -f
## 查看最近100行日志
sudo journalctl -u task_manager-psql.service -n 100
## 检查服务是否启用
sudo systemctl is-enabled task_manager-psql.service