package issues

import (
	"database/sql"
	"log"
	"strconv"
	"time"

	"go-task/internal/models"

	"github.com/gin-gonic/gin"
)

// ==============================
// 工具函数
// ==============================

// nullStringToString 将sql.NullString转换为interface{}，NULL值返回nil
func nullStringToString(ns sql.NullString) interface{} {
	if ns.Valid {
		return ns.String
	}
	return nil
}

// stringToNullString 将string转换为sql.NullString，空字符串被视为NULL
func stringToNullString(s string) sql.NullString {
	if s == "" {
		return sql.NullString{Valid: false}
	}
	return sql.NullString{String: s, Valid: true}
}

// stringPtrToString 将*string转换为string，nil指针返回空字符串
func stringPtrToString(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// ==============================
// 议题相关路由
// ==============================

// RegisterOpinionRoutes 注册意见管理路由
// api: Gin路由组
// db: 数据库连接
// getUser: 获取当前用户函数
// fail: 失败响应函数
// succ: 成功响应函数
func RegisterOpinionRoutes(api *gin.RouterGroup, db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) {

	// ==============================
	// 意见管理
	// ==============================

	// 提交意见
	api.POST("/issues/:issueId/opinions", createOpinion(db, getUser, fail, succ))

	// 更新意见
	api.PUT("/issues/:issueId/opinions/:opinionId", updateOpinion(db, getUser, fail, succ))

	// 删除意见
	api.DELETE("/issues/:issueId/opinions/:opinionId", deleteOpinion(db, getUser, fail, succ))
}

// ==============================
// 意见管理处理函数
// ==============================

// createOpinion 提交意见
func createOpinion(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		idStr := c.Param("issueId")
		issueID, err := strconv.ParseInt(idStr, 10, 64)
		if err != nil {
			fail(c, 400, "无效ID")
			return
		}

		var req struct {
			Content  string `json:"content" binding:"required"`
			Category string `json:"category"`
			ParentID *int64 `json:"parent_id"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		_, err = db.Exec(`INSERT INTO opinions(issue_id, user_id, content, category, parent_id, created_at, updated_at)
			VALUES($1,$2,$3,$4,$5,$6,$6)`,
			issueID, u.ID, req.Content, req.Category, req.ParentID, time.Now())

		if err != nil {
			log.Println("create opinion err=", err)
			fail(c, 500, "提交失败")
			return
		}

		succ(c, gin.H{"message": "意见提交成功"})
	}
}

// updateOpinion 更新意见
func updateOpinion(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		opinionIdStr := c.Param("opinionId")
		issueID, err := strconv.ParseInt(issueIdStr, 10, 64)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}
		opinionID, err := strconv.ParseInt(opinionIdStr, 10, 64)
		if err != nil {
			fail(c, 400, "无效意见ID")
			return
		}

		var req struct {
			Content  string `json:"content" binding:"required"`
			Category string `json:"category"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 检查意见是否存在且属于当前用户
		var userID int
		err = db.QueryRow(`SELECT user_id FROM opinions WHERE id = $1 AND issue_id = $2`, opinionID, issueID).Scan(&userID)
		if err == sql.ErrNoRows {
			fail(c, 404, "意见不存在")
			return
		}
		if err != nil {
			log.Println("check opinion ownership err=", err)
			fail(c, 500, "查询失败")
			return
		}

		// 检查议题状态
		var status string
		err = db.QueryRow(`SELECT status FROM issues WHERE id = $1`, issueID).Scan(&status)
		if err != nil {
			fail(c, 500, "查询失败")
			return
		}

		// 状态验证
		if status != "征求意见中" {
			fail(c, 400, "只能编辑征求意见中的意见")
			return
		}

		_, err = db.Exec(`UPDATE opinions SET content = $1, category = $2, updated_at = $3 WHERE id = $4`,
			req.Content, req.Category, time.Now(), opinionID)

		if err != nil {
			log.Println("update opinion err=", err)
			fail(c, 500, "更新失败")
			return
		}

		succ(c, gin.H{"message": "意见更新成功"})
	}
}

// deleteOpinion 删除意见
func deleteOpinion(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		opinionIdStr := c.Param("opinionId")
		issueID, err := strconv.ParseInt(issueIdStr, 10, 64)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}
		opinionID, err := strconv.ParseInt(opinionIdStr, 10, 64)
		if err != nil {
			fail(c, 400, "无效意见ID")
			return
		}

		// 检查意见是否存在且属于当前用户
		var userID int
		err = db.QueryRow(`SELECT user_id FROM opinions WHERE id = $1 AND issue_id = $2`, opinionID, issueID).Scan(&userID)
		if err == sql.ErrNoRows {
			fail(c, 404, "意见不存在")
			return
		}
		if err != nil {
			log.Println("check opinion ownership err=", err)
			fail(c, 500, "查询失败")
			return
		}

		// 检查议题状态
		var status string
		err = db.QueryRow(`SELECT status FROM issues WHERE id = $1`, issueID).Scan(&status)
		if err != nil {
			fail(c, 500, "查询失败")
			return
		}

		// 状态验证
		if status != "征求意见中" {
			fail(c, 400, "只能删除征求意见中的意见")
			return
		}

		_, err = db.Exec(`DELETE FROM opinions WHERE id = $1`, opinionID)

		if err != nil {
			log.Println("delete opinion err=", err)
			fail(c, 500, "删除失败")
			return
		}

		succ(c, gin.H{"message": "意见删除成功"})
	}
}
