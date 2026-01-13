// fname: database.go
package models

import (
	"database/sql"
	"fmt"
	"log"
	"os"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/sessions"
	"github.com/lib/pq"
	_ "github.com/lib/pq"
)

// ---------- 全局对象 ----------
var (
	Db    *sql.DB
	Store = sessions.NewCookieStore([]byte("go-task-secret"))
)

// ---------- 连接数据库 -------------------
// ---------- 数据库 PostgreSQL ----------
func InitDB(userName string, rootPwd string) (*sql.DB, error) {
	// 1. 先连 postgres 库，创建目标库
	// 支持通过环境变量 `DB_HOST` 覆盖默认的 127.0.0.1，便于容器化部署
	host := os.Getenv("DB_HOST")
	if host == "" {
		host = "127.0.0.1"
	}
	dsn := fmt.Sprintf("host=%s port=5432 user=%s password=%s dbname=postgres sslmode=disable", host, userName, rootPwd)
	db_con, err := sql.Open("postgres", dsn)
	if err != nil {
		log.Println("open postgres err =", err)
		return nil, err
	}
	// 创建数据库（PostgreSQL 里 DATABASE 不能带 CHARACTER SET）
	if _, err := db_con.Exec(`CREATE DATABASE task_manager`); err != nil {
		// 如果库已存在会报 42P04，忽略即可
		if pqErr, ok := err.(*pq.Error); !ok || pqErr.Code != "42P04" {
			log.Println("create db task_manager err =", err)
			return nil, err
		}
	}
	if _, err := db_con.Exec(`CREATE DATABASE task_manager_back`); err != nil {
		// 如果库已存在会报 42P04，忽略即可
		if pqErr, ok := err.(*pq.Error); !ok || pqErr.Code != "42P04" {
			log.Println("create db task_manager_back err =", err)
			return nil, err
		}
	}
	db_con.Close()

	// 2. 连到目标库，建表
	dsn = fmt.Sprintf("host=%s port=5432 user=%s password=%s dbname=task_manager sslmode=disable", host, userName, rootPwd)
	Db, err = sql.Open("postgres", dsn)
	if err != nil {
		log.Println("open db task_manager err =", err)
		return nil, err
	} else {
		log.Println("open db task_manager succ")
	}

	// 安装 dblink 扩展用于备份
	if _, err = Db.Exec(`CREATE EXTENSION IF NOT EXISTS dblink`); err != nil {
		log.Println("create extension dblink err =", err)
		return nil, err
	}

	// users
	if _, err = Db.Exec(`CREATE TABLE IF NOT EXISTS users (
		id SERIAL PRIMARY KEY,
		nickname VARCHAR(64) NOT NULL,
		wechat_id VARCHAR(128) NOT NULL UNIQUE,
		password VARCHAR(128) NOT NULL,
		role VARCHAR(32) DEFAULT '实习成员',
		created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
	)`); err != nil {
		log.Fatal("create table users err=", err)
	}
	// 用触发器实现 ON UPDATE CURRENT_TIMESTAMP
	Db.Exec(`
		CREATE OR REPLACE FUNCTION set_updated_at()
		RETURNS TRIGGER AS $$
		BEGIN
			NEW.updated_at = CURRENT_TIMESTAMP;
			RETURN NEW;
		END;
		$$ LANGUAGE plpgsql`)
	Db.Exec(`
		CREATE TRIGGER trg_users_updated
		BEFORE UPDATE ON users
		FOR EACH ROW
		EXECUTE FUNCTION set_updated_at()`)

	// labors
	Db.Exec(`CREATE TABLE IF NOT EXISTS labors (
		id BIGSERIAL PRIMARY KEY,
		name VARCHAR(255) NOT NULL,
		worker_wechat VARCHAR(128) NOT NULL,
		start_at TIMESTAMPTZ NOT NULL,
		end_at TIMESTAMPTZ DEFAULT NULL,
		weight FLOAT DEFAULT 1,
		points FLOAT DEFAULT 0,
		created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
	)`)
	Db.Exec(`
		CREATE TRIGGER trg_labors_updated
		BEFORE UPDATE ON labors
		FOR EACH ROW
		EXECUTE FUNCTION set_updated_at()`)

	// evaluations
	Db.Exec(`CREATE TABLE IF NOT EXISTS evaluations (
		id SERIAL PRIMARY KEY,
		labor_id BIGINT NOT NULL,
		evaluator_id INTEGER NOT NULL,
		eval_coeff REAL NOT NULL,
		reason TEXT NOT NULL,
		evidence TEXT NOT NULL,
		created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		UNIQUE(labor_id, evaluator_id),
		FOREIGN KEY (labor_id) REFERENCES labors(id) ON DELETE CASCADE
	)`)
	Db.Exec(`
		CREATE TRIGGER trg_evaluations_updated
		BEFORE UPDATE ON evaluations
		FOR EACH ROW
		EXECUTE FUNCTION set_updated_at()`)

	// —— 意见系统表 ——

	// issues (议题)
	Db.Exec(`CREATE TABLE IF NOT EXISTS issues (
		id BIGSERIAL PRIMARY KEY,
		title VARCHAR(255) NOT NULL,
		is_emergency BOOLEAN DEFAULT FALSE,
		type VARCHAR(64) NOT NULL,
		content TEXT NOT NULL,
		voting_proposal TEXT, -- 表决方案
		opinion_analysis TEXT, -- 观点分析
		facts_materials TEXT, -- 事实材料
		proposer_id INTEGER NOT NULL,
		deputy_id INTEGER,
		submission_targets TEXT NOT NULL, -- JSON array
		voting_date DATE NOT NULL,
		status VARCHAR(64) NOT NULL,
		decision_history TEXT, -- JSON
		read_percentage REAL DEFAULT 0,
		executor_id INTEGER,
		created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (proposer_id) REFERENCES users(id),
		FOREIGN KEY (deputy_id) REFERENCES users(id),
		FOREIGN KEY (executor_id) REFERENCES users(id)
	)`)
	Db.Exec(`
		CREATE TRIGGER trg_issues_updated
		BEFORE UPDATE ON issues
		FOR EACH ROW
		EXECUTE FUNCTION set_updated_at()`)

	// opinions (意见)
	Db.Exec(`CREATE TABLE IF NOT EXISTS opinions (
		id BIGSERIAL PRIMARY KEY,
		issue_id BIGINT NOT NULL,
		user_id INTEGER NOT NULL,
		content TEXT NOT NULL,
		category VARCHAR(64),
		parent_id BIGINT,
		created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE,
		FOREIGN KEY (user_id) REFERENCES users(id),
		FOREIGN KEY (parent_id) REFERENCES opinions(id)
	)`)

	// votes (投票)
	Db.Exec(`CREATE TABLE IF NOT EXISTS votes (
		id SERIAL PRIMARY KEY,
		issue_id BIGINT NOT NULL,
		user_id INTEGER NOT NULL,
		vote VARCHAR(16) NOT NULL,
		created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		UNIQUE(issue_id, user_id),
		FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE,
		FOREIGN KEY (user_id) REFERENCES users(id)
	)`)
	Db.Exec(`
		CREATE TRIGGER trg_votes_updated
		BEFORE UPDATE ON votes
		FOR EACH ROW
		EXECUTE FUNCTION set_updated_at()`)

	// decisions (表决)
	Db.Exec(`CREATE TABLE IF NOT EXISTS decisions (
		id SERIAL PRIMARY KEY,
		issue_id BIGINT NOT NULL,
		deadline TIMESTAMPTZ NOT NULL,
		judgment_type VARCHAR(64) NOT NULL,
		executors TEXT NOT NULL, -- JSON array
		execution_deadline TIMESTAMPTZ,
		result VARCHAR(64),
		created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		UNIQUE(issue_id),
		FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE
	)`)

	// attachments (附件)
	Db.Exec(`CREATE TABLE IF NOT EXISTS attachments (
		id SERIAL PRIMARY KEY,
		issue_id BIGINT NOT NULL,
		file_path VARCHAR(512) NOT NULL,
		file_type VARCHAR(64) NOT NULL,
		created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE
	)`)

	// favorites (收藏)
	Db.Exec(`CREATE TABLE IF NOT EXISTS favorites (
		id SERIAL PRIMARY KEY,
		user_id INTEGER NOT NULL,
		issue_id BIGINT NOT NULL,
		UNIQUE(user_id, issue_id),
		FOREIGN KEY (user_id) REFERENCES users(id),
		FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE
	)`)

	// read_status (已读状态)
	Db.Exec(`CREATE TABLE IF NOT EXISTS read_status (
		id SERIAL PRIMARY KEY,
		user_id INTEGER NOT NULL,
		issue_id BIGINT NOT NULL,
		read_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		UNIQUE(user_id, issue_id),
		FOREIGN KEY (user_id) REFERENCES users(id),
		FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE
	)`)

	// leave_records (休假记录)
	Db.Exec(`CREATE TABLE IF NOT EXISTS leave_records (
		id BIGSERIAL PRIMARY KEY,
		user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		leave_date DATE NOT NULL,
		status VARCHAR(32) NOT NULL DEFAULT '休假空闲',
		created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
	)`)
	Db.Exec(`CREATE INDEX IF NOT EXISTS idx_leave_records_user_id ON leave_records(user_id)`)
	Db.Exec(`CREATE INDEX IF NOT EXISTS idx_leave_records_leave_date ON leave_records(leave_date)`)
	Db.Exec(`CREATE INDEX IF NOT EXISTS idx_leave_records_status ON leave_records(status)`)

	// 为 leave_records 添加 updated_at 触发器
	Db.Exec(`
		CREATE TRIGGER trg_leave_records_updated
		BEFORE UPDATE ON leave_records
		FOR EACH ROW
		EXECUTE FUNCTION set_updated_at()`)

	return Db, nil
}

// ---------- 会话 ----------
func GetUser(c *gin.Context) *User {
	s, _ := Store.Get(c.Request, "sess")
	v := s.Values["user"]
	var u *User
	var userID int
	if id, ok := v.(int); ok {
		userID = id
	} else if existingUser, ok := v.(*User); ok {
		userID = existingUser.ID
	} else {
		return nil
	}
	// 从数据库查询完整用户信息
	var user User
	row := Db.QueryRow("SELECT id, nickname, wechat_id, password, role, status, department, introduction, created_at FROM users WHERE id=$1", userID)
	err := row.Scan(&user.ID, &user.Nickname, &user.WechatID, &user.Password, &user.Role, &user.Status, &user.Department, &user.Introduction, &user.CreatedAt)
	if err == nil {
		u = &user
	}
	return u
}
