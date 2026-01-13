# 后端转技术栈
php -> go


# commands
## 初始化
go mod tidy
go mod init go-task
go get github.com/gin-gonic/gin github.com/gorilla/sessions github.com/go-sql-driver/mysql golang.org/x/crypto/bcrypt
## 运行
go run main.go
## 镜像
### 阿里云 Go 模块镜像 + 直连 sum 校验
go env -w GOPROXY=https://mirrors.aliyun.com/goproxy/,direct
go mod tidy
## 使用本地go(when not have go version 1.24.11)
export GOPROXY=https://mirrors.aliyun.com/goproxy/,direct
go env -w GOTOOLCHAIN=local
go install golang.org/dl/go1.24.11@latest
go env -w GOTOOLCHAIN=auto

# 调试
go install github.com/go-delve/delve/cmd/dlv@latest
echo 'export PATH=$PATH:$HOME/go/bin' >> ~/.bashrc   # 或 ~/.zshrc
source ~/.bashrc
dlv version