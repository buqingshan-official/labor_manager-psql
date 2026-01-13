package users

import (
	"database/sql"
	"fmt"
	"strconv"
	"strings"
	"time"

	"go-task/internal/models"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

// ---------- 会话 ----------
func setUser(c *gin.Context, u *models.User) {
	s, _ := models.Store.Get(c.Request, "sess")
	// 只存储用户ID以节省会话空间，但getUser时会查询完整数据
	s.Values["user"] = u.ID
	s.Save(c.Request, c.Writer)
}

// ---------- 路由 ----------
func RegisterUserRoutes(r *gin.RouterGroup, db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) {
	// session
	r.GET("/session", func(c *gin.Context) {
		u := getUser(c)
		succ(c, gin.H{"session": u})
	})
	// login
	r.POST("/login", func(c *gin.Context) {
		var in struct {
			Wechat   string `json:"wechat"`
			Password string `json:"password"`
		}
		if err := c.ShouldBindJSON(&in); err != nil {
			fail(c, 400, "参数错误")
			return
		}
		var u models.User
		row := db.QueryRow("SELECT id,wechat_id,nickname,password FROM users WHERE wechat_id=$1", in.Wechat)
		if err := row.Scan(&u.ID, &u.WechatID, &u.Nickname, &u.Password); err != nil {
			fail(c, 401, "用户不存在")
			return
		}
		// 兼容明文 & hash
		ok := bcrypt.CompareHashAndPassword([]byte(u.Password), []byte(in.Password)) == nil || u.Password == in.Password
		if !ok {
			fail(c, 401, "密码错误")
			return
		}
		u.Password = ""
		setUser(c, &u)
		succ(c, gin.H{"nickname": u.Nickname})
	})
	// register
	r.POST("/register", func(c *gin.Context) {
		var in struct {
			Wechat   string `json:"wechat"`
			Nickname string `json:"nickname"`
			Password string `json:"password"`
		}
		if err := c.ShouldBindJSON(&in); err != nil {
			fail(c, 400, "参数错误")
			return
		}
		if in.Nickname == "" {
			in.Nickname = in.Wechat
		}
		hash, _ := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
		_, err := db.Exec("INSERT INTO users(nickname,wechat_id,password,role) VALUES($1,$2,$3,$4)",
			in.Nickname, in.Wechat, string(hash), "申请成员")
		if err != nil {
			fail(c, 500, "注册失败")
			return
		}
		succ(c, nil)
	})
	// list users
	r.GET("/users", func(c *gin.Context) {
		if getUser(c) == nil {
			fail(c, 401, "未登录")
			return
		}
		rows, err := db.Query(`SELECT id, nickname, wechat_id, role, status, department, org_position, work_position, introduction, created_at FROM users ORDER BY id`)
		if err != nil {
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		var list []struct {
			ID           int     `json:"id"`
			Nickname     string  `json:"nickname"`
			WechatID     string  `json:"wechat_id"`
			Role         string  `json:"role"`
			Status       string  `json:"status"`
			Department   string  `json:"department"`
			OrgPosition  string  `json:"org_position"`
			WorkPosition string  `json:"work_position"`
			Introduction string  `json:"introduction"`
			CreatedAt    *string `json:"created_at"`
		}
		for rows.Next() {
			var u struct {
				ID           int     `json:"id"`
				Nickname     string  `json:"nickname"`
				WechatID     string  `json:"wechat_id"`
				Role         string  `json:"role"`
				Status       string  `json:"status"`
				Department   string  `json:"department"`
				OrgPosition  string  `json:"org_position"`
				WorkPosition string  `json:"work_position"`
				Introduction string  `json:"introduction"`
				CreatedAt    *string `json:"created_at"`
			}
			if err := rows.Scan(&u.ID, &u.Nickname, &u.WechatID, &u.Role, &u.Status, &u.Department, &u.OrgPosition, &u.WorkPosition, &u.Introduction, &u.CreatedAt); err != nil {
				continue
			}
			list = append(list, u)
		}
		succ(c, gin.H{"users": list})
	})
	// update user
	r.PUT("/users/:id", func(c *gin.Context) {
		if getUser(c) == nil {
			fail(c, 401, "未登录")
			return
		}

		idStr := c.Param("id")
		id, err := strconv.Atoi(idStr)
		if err != nil || id == 0 {
			fail(c, 400, "无效的用户ID")
			return
		}

		var in struct {
			Role         string  `json:"role"`
			Status       *string `json:"status,omitempty"`
			Department   *string `json:"department,omitempty"`
			OrgPosition  *string `json:"org_position,omitempty"`
			WorkPosition *string `json:"work_position,omitempty"`
			Introduction *string `json:"introduction,omitempty"`
			CreatedAt    *string `json:"created_at"`
		}
		if err := c.ShouldBindJSON(&in); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 白名单字段验证
		sets := []string{}
		args := []interface{}{}
		idx := 1

		if in.Role != "" {
			if in.Role != "实习成员" && in.Role != "正式成员" && in.Role != "核心成员" {
				fail(c, 400, "无效的成员权限值")
				return
			}
			sets = append(sets, fmt.Sprintf("role=$%d", idx))
			args = append(args, in.Role)
			idx++
		}

		if in.Status != nil {
			// status 可以是空字符串（表示清空）
			sets = append(sets, fmt.Sprintf("status=$%d", idx))
			args = append(args, *in.Status)
			idx++
		}

		if in.Department != nil {
			// department 可以是空字符串（表示清空）
			sets = append(sets, fmt.Sprintf("department=$%d", idx))
			args = append(args, *in.Department)
			idx++
		}

		if in.OrgPosition != nil {
			// org_position 可以是空字符串（表示清空）
			sets = append(sets, fmt.Sprintf("org_position=$%d", idx))
			args = append(args, *in.OrgPosition)
			idx++
		}

		if in.WorkPosition != nil {
			// work_position 可以是空字符串（表示清空）
			sets = append(sets, fmt.Sprintf("work_position=$%d", idx))
			args = append(args, *in.WorkPosition)
			idx++
		}

		if in.Introduction != nil {
			// introduction 可以是空字符串（表示清空）
			sets = append(sets, fmt.Sprintf("introduction=$%d", idx))
			args = append(args, *in.Introduction)
			idx++
		}

		if in.CreatedAt != nil {
			if *in.CreatedAt == "" {
				// 清空创建时间
				sets = append(sets, "created_at=NULL")
			} else {
				// 验证时间格式
				if _, err := time.Parse(time.RFC3339, *in.CreatedAt); err != nil {
					fail(c, 400, "无效的时间格式")
					return
				}
				sets = append(sets, fmt.Sprintf("created_at=$%d", idx))
				args = append(args, *in.CreatedAt)
				idx++
			}
		}

		if len(sets) == 0 {
			fail(c, 400, "没有需要更新的字段")
			return
		}

		args = append(args, id)
		sql := "UPDATE users SET " + strings.Join(sets, ", ") + " WHERE id=$" + strconv.Itoa(idx)

		if _, err := db.Exec(sql, args...); err != nil {
			fail(c, 500, "更新用户失败")
			return
		}

		succ(c, gin.H{"message": "用户更新成功"})
	})
	// delete user
	r.DELETE("/users/:id", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}
		if u.Role != "核心成员" {
			fail(c, 403, "无权限")
			return
		}

		idStr := c.Param("id")
		id, err := strconv.Atoi(idStr)
		if err != nil || id == 0 {
			fail(c, 400, "无效的用户ID")
			return
		}

		// 不能删除自己
		if id == u.ID {
			fail(c, 400, "不能删除自己")
			return
		}

		// 检查用户是否存在
		var exists bool
		err = db.QueryRow("SELECT EXISTS(SELECT 1 FROM users WHERE id=$1)", id).Scan(&exists)
		if err != nil || !exists {
			fail(c, 404, "用户不存在")
			return
		}

		// 删除用户
		_, err = db.Exec("DELETE FROM users WHERE id=$1", id)
		if err != nil {
			fail(c, 500, "删除失败")
			return
		}

		succ(c, gin.H{"message": "用户删除成功"})
	})
}
