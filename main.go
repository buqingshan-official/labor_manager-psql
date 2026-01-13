// fname: main.go
package main

// ----------- 依赖 -------------
import (
	_ "embed"
	"encoding/gob"
	"encoding/json"
	"go-task/internal/image"
	"go-task/internal/issues"
	"go-task/internal/labors"
	"go-task/internal/models"
	"go-task/internal/users"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	_ "github.com/go-sql-driver/mysql"
	"github.com/gorilla/sessions"
	// registers the “mysql” driver
)

func normalizeMySQLDatetime(iso string) (string, error) {
	t, err := time.Parse(time.RFC3339, iso) // 解析 ISO-8601
	if err != nil {
		return "", err
	}
	return t.Format("2006-01-02 15:04:05"), nil // 输出 MySQL 格式
}

// ---------- 全局对象 ----------
var (
	cfgFile = "./config.json"
	conf    struct {
		DBRootPwd    string   `json:"db_root_password"`
		DBUserName   string   `json:"db_user_name"`
		AllowedUsers []string `json:"allowed_users"`
	}
)

// ---------- 数据模型 ----------
// 现在在 internal/models 包中

// ---------- 工具 ----------
func fail(c *gin.Context, code int, msg string) {
	c.JSON(code, gin.H{"ok": false, "error": msg})
}
func succ(c *gin.Context, data gin.H) {
	if data == nil {
		data = gin.H{}
	}
	data["ok"] = true
	c.JSON(200, data)
}

// 防止路径穿越，统一放在 uploads/ 目录
func safeDeleteFile(path string) error {
	if path == "" || filepath.IsAbs(path) {
		return nil
	}
	return os.Remove(filepath.Join("uploads", filepath.Clean(path)))
}

// ---------- 配置初始化 ----------
func firstRun() {
	// 如果 config.json 已存在，直接读
	if _, err := os.Stat(cfgFile); err == nil {
		loadConfig()
		log.Println("conf.DBRootPwd is ", conf.DBRootPwd)
		log.Println("conf.DBUserName is ", conf.DBUserName)
		log.Printf("allowedUsers: %+v", conf.AllowedUsers)
		return
	}
	// 不存在则生成空配置，等待用户 POST /init
	saveConfig()
}

func loadConfig() {
	b, _ := os.ReadFile(cfgFile)
	json.Unmarshal(b, &conf)
}

func saveConfig() {
	b, _ := json.MarshalIndent(conf, "", "  ")
	os.WriteFile(cfgFile, b, 0644)
}

// ---------- 会话 ----------

// NoCache 中間件：強制瀏覽器每次都從伺服器獲取最新檔案
func NoCache() gin.HandlerFunc {
	return func(c *gin.Context) {
		// 檢查是否為靜態資源請求（例如包含 /static/ 的路徑）
		if strings.HasPrefix(c.Request.URL.Path, "/static/") {
			c.Header("Cache-Control", "no-cache, no-store, max-age=0, must-revalidate")
			c.Header("Pragma", "no-cache")
			c.Header("Expires", "0")
		}
		c.Next()
	}
}

// ---------- 路由 ----------
func main() {
	// 让sessions 能序列化 User
	gob.Register(&models.User{})
	// 设置sessions选项
	models.Store.Options = &sessions.Options{
		Path:     "/",
		MaxAge:   86400 * 90, // 90 天
		HttpOnly: true,
		Secure:   false, // 本地 dev 可 false；生产环境 true
		SameSite: http.SameSiteLaxMode,
	}
	firstRun()
	// ========== 初始化数据库 ==========
	if _, err := models.InitDB(conf.DBUserName, conf.DBRootPwd); err != nil {
		log.Fatal("database init error")
	}
	// ========== 建立路由 =============
	r := gin.Default()
	r.Use(NoCache())
	// 开发期允许前端拉配置
	r.StaticFile("/config.json", "./config.json")
	// 静态文件
	//r.Static("/static/css", "./static/css")
	//r.Static("/static/js", "./static/js")
	// 让 gin 能托管原前端 html
	// 改成：把 /html 目录整个挂载，gin 会按文件名自动回源
	r.Static("/static", "./static")
	// ========== 初始化页面（同 init.php） ==========
	r.POST("/init", func(c *gin.Context) {
		root := c.PostForm("root_pwd")
		dbown := c.PostForm("user_name")
		conf.DBRootPwd = root
		conf.DBUserName = dbown
		saveConfig() // 先落盘，避免下次重启又进来
		c.Redirect(302, "/")
	})

	// ========== 首页（同 index.php） ==========
	r.GET("/", func(c *gin.Context) {
		// 1. 未初始化 -> /init
		if _, err := os.Stat(cfgFile); os.IsNotExist(err) {
			c.Redirect(http.StatusFound, "init")
			return
		}
		// 2. 已登录 -> timer.html
		if models.GetUser(c) != nil {
			c.Redirect(http.StatusFound, "/static/timer.html")
			return
		}
		// 3. 未登录 -> auth.html
		c.Redirect(http.StatusFound, "/static/auth.html")
	})

	r.GET("/init", func(c *gin.Context) {
		c.Header("Content-Type", "text/html;charset=utf-8")
		c.String(200, initHTML)
	})
	// ========== API（同 api.php） ==========
	api := r.Group("/api")
	{
		// users
		users.RegisterUserRoutes(api, models.Db, models.GetUser, fail, succ)
		// labors
		labors.RegisterLaborRoutes(api, models.Db, models.GetUser, fail, succ)
		// imgs
		image.RegisterImageRoutes(api, models.Db, models.GetUser, fail, succ)
		// issues
		issues.RegisterIssueRoutes(api, models.Db, models.GetUser, fail, succ)
		// opinions
		issues.RegisterOpinionRoutes(api, models.Db, models.GetUser, fail, succ)
		// vote
		issues.RegisterVoteRoutes(api, models.Db, models.GetUser, fail, succ)
		// 停止自动检查投票截止时间，改由人工手动截至
		// issues.StartVoteDeadlineChecker(models.Db)
	}
	log.Println("listen :8888")
	r.Run(":8888")
}

// ---------- 内嵌页面（同 PHP 的 init.php & index.php） ----------
var initHTML = `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>系统初始化</title><link rel="stylesheet" href="/css/style.css"></head><body>
<main style="max-width:720px;margin:24px auto;padding:16px;">
<h1>系统初始化</h1>
<form method="post">
<input type="password" name="root_pwd" style="width:100%" placeholder="MySQL root 密码"/>
<div style="margin-top:12px"><button type="submit">初始化</button></div>
</form></main></body></html>`

/*
var indexHTML = `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>劳动计时系统</title><link rel="stylesheet" href="/css/style.css"></head><body>
<main style="max-width:720px;margin:24px auto;padding:16px;">
<h1>劳动计时系统（Go 版）</h1>
<p>初始化已完成，请继续开发前端或调用 API。</p>
</main></body></html>`
*/
