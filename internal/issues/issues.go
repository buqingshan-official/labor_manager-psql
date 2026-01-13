package issues

import (
	"database/sql"
	"log"
	"strconv"
	"strings"
	"time"

	"go-task/internal/models"

	"github.com/gin-gonic/gin"
)

// 工具函数定义在 opinions.go 中

// ==============================
// 议题管理路由
// ==============================

// RegisterIssueRoutes 注册议题管理路由
func RegisterIssueRoutes(api *gin.RouterGroup, db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) {

	// ==============================
	// 议题管理
	// ==============================

	// 创建议题
	api.POST("/issues", createIssue(db, getUser, fail, succ))

	// 获取议题列表
	api.GET("/issues", getIssues(db, getUser, fail, succ))

	// 获取议题详情
	api.GET("/issues/:issueId", getIssueDetail(db, getUser, fail, succ))

	// 更新议题
	api.PUT("/issues/:issueId", updateIssue(db, getUser, fail, succ))

	// 删除议题
	api.DELETE("/issues/:issueId", deleteIssue(db, getUser, fail, succ))

	// ==============================
	// 用户操作
	// ==============================

	// 标记已读
	api.POST("/issues/:issueId/read", markAsRead(db, getUser, fail, succ))

	// 收藏/取消收藏
	api.POST("/issues/:issueId/favorite", toggleFavorite(db, getUser, fail, succ))

	// ==============================
	// 标记管理
	// ==============================

	// 设置标记
	api.POST("/issues/:issueId/marks", setIssueMark(db, getUser, fail, succ))

	// 获取用户标记
	api.GET("/issues/:issueId/marks", getUserMarks(db, getUser, fail, succ))

	// 获取议题标记统计
	api.GET("/issues/:issueId/marks/stats", getIssueMarksStats(db, getUser, fail, succ))

	// ==============================
	// 管理功能
	// ==============================

	// 获取议题已读人员列表
	api.GET("/issues/:issueId/read-users", getReadUsers(db, getUser, fail, succ))

	// 手动添加已读人员
	api.POST("/issues/:issueId/manual-read", addManualRead(db, getUser, fail, succ))

	// 手动添加意见确定人员
	api.POST("/issues/:issueId/manual-opinion", addManualOpinion(db, getUser, fail, succ))
}

// ==============================
// 议题管理处理函数
// ==============================

// createIssue 创建议题
func createIssue(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		var req struct {
			Title             string `json:"title" binding:"required"`
			IsEmergency       bool   `json:"is_emergency"`
			Type              string `json:"type" binding:"required"`
			Content           string `json:"content" binding:"required"`
			ProposerID        int    `json:"proposer_id" binding:"required"`
			VotingProposal    string `json:"voting_proposal"`
			OpinionAnalysis   string `json:"opinion_analysis"`
			FactsMaterials    string `json:"facts_materials"`
			DeputyID          *int   `json:"deputy_id"`
			SubmissionTargets string `json:"submission_targets" binding:"required"`
			VotingDate        string `json:"voting_date" binding:"required"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 验证提议人ID是否存在
		var proposerExists bool
		err := db.QueryRow(`SELECT EXISTS(SELECT 1 FROM users WHERE id = $1)`, req.ProposerID).Scan(&proposerExists)
		if err != nil || !proposerExists {
			fail(c, 400, "无效的提议人ID")
			return
		}

		res, err := db.Exec(`INSERT INTO issues(title, is_emergency, type, content, voting_proposal, opinion_analysis, facts_materials, proposer_id, submitter_id, deputy_id,
			submission_targets, voting_date, status, created_at, updated_at)
			VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'征求意见中',$13,$13)`,
			req.Title, req.IsEmergency, req.Type, req.Content,
			stringToNullString(req.VotingProposal), stringToNullString(req.OpinionAnalysis), stringToNullString(req.FactsMaterials),
			req.ProposerID, u.ID, req.DeputyID, req.SubmissionTargets, req.VotingDate, time.Now())

		if err != nil {
			log.Println("create issue err=", err)
			fail(c, 500, "创建失败")
			return
		}

		id, _ := res.LastInsertId()
		succ(c, gin.H{"id": id})
	}
}

// getIssues 获取议题列表
func getIssues(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		status := c.Query("status")
		userIssues := c.Query("user_issues")
		typeFilter := c.Query("type")

		query := `SELECT i.id, i.title, i.is_emergency, i.type, i.status, i.voting_date, i.created_at,
			u.nickname AS proposer_name, CASE WHEN rs.user_id IS NOT NULL THEN true ELSE false END AS is_read
			FROM issues i
			LEFT JOIN users u ON i.proposer_id = u.id
			LEFT JOIN read_status rs ON i.id = rs.issue_id AND rs.user_id = $1`

		var whereParts []string
		var params []interface{}
		params = append(params, u.ID)
		idx := 2

		if status != "" {
			whereParts = append(whereParts, `i.status = $`+strconv.Itoa(idx))
			params = append(params, status)
			idx++
		}

		if userIssues == "submitted" {
			whereParts = append(whereParts, `i.proposer_id = $`+strconv.Itoa(idx))
			params = append(params, u.ID)
			idx++
		} else if userIssues == "favorite" {
			query += ` INNER JOIN favorites f ON i.id = f.issue_id AND f.user_id = $` + strconv.Itoa(idx)
			params = append(params, u.ID)
			idx++
		}

		if typeFilter != "" {
			whereParts = append(whereParts, `i.type = $`+strconv.Itoa(idx))
			params = append(params, typeFilter)
			idx++
		}

		where := ""
		if len(whereParts) > 0 {
			where = "WHERE " + strings.Join(whereParts, " AND ")
		}

		query += " " + where + " ORDER BY i.created_at DESC"

		rows, err := db.Query(query, params...)
		if err != nil {
			log.Println("get issues err=", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		var issues []gin.H
		for rows.Next() {
			var id int64
			var title, issueType, status, votingDate, proposerName string
			var isEmergency bool
			var isRead bool
			var createdAt time.Time

			err := rows.Scan(&id, &title, &isEmergency, &issueType, &status, &votingDate, &createdAt, &proposerName, &isRead)
			if err != nil {
				continue
			}

			issues = append(issues, gin.H{
				"id":            id,
				"title":         title,
				"is_emergency":  isEmergency,
				"type":          issueType,
				"status":        status,
				"voting_date":   votingDate,
				"created_at":    createdAt,
				"proposer_name": proposerName,
				"is_read":       isRead,
			})
		}

		succ(c, gin.H{"issues": issues})
	}
}

// getIssueDetail 获取议题详情
func getIssueDetail(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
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

		// 查询议题基本信息
		var issue gin.H
		var title, issueType, content, submissionTargets, votingDate, status string
		var votingProposal, opinionAnalysis, factsMaterials sql.NullString
		var isEmergency bool
		var proposerID, submitterID int
		var deputyID, executorID *int
		var decisionHistory *string
		var readPercentage float64
		var createdAt, updatedAt time.Time

		err = db.QueryRow(`SELECT id, title, is_emergency, type, content, voting_proposal, opinion_analysis, facts_materials, proposer_id, submitter_id, deputy_id,
			submission_targets, voting_date, status, decision_history, read_percentage,
			executor_id, created_at, updated_at FROM issues WHERE id = $1`, issueID).
			Scan(&issueID, &title, &isEmergency, &issueType, &content, &votingProposal, &opinionAnalysis, &factsMaterials, &proposerID, &submitterID, &deputyID,
				&submissionTargets, &votingDate, &status, &decisionHistory, &readPercentage,
				&executorID, &createdAt, &updatedAt)

		if err == sql.ErrNoRows {
			fail(c, 404, "议题不存在")
			return
		}
		if err != nil {
			log.Println("error =", err)
			fail(c, 500, "查询失败")
			return
		}

		// 获取提议人和提交人姓名
		var proposerName, submitterName string
		db.QueryRow(`SELECT nickname FROM users WHERE id = $1`, proposerID).Scan(&proposerName)
		db.QueryRow(`SELECT nickname FROM users WHERE id = $1`, submitterID).Scan(&submitterName)

		// 检查用户是否已读
		var isRead bool
		err = db.QueryRow(`SELECT EXISTS(SELECT 1 FROM read_status WHERE user_id = $1 AND issue_id = $2)`, u.ID, issueID).Scan(&isRead)
		if err != nil {
			log.Println("check read status err=", err)
			isRead = false
		}

		issue = gin.H{
			"id":                 issueID,
			"title":              title,
			"is_emergency":       isEmergency,
			"type":               issueType,
			"content":            content,
			"voting_proposal":    nullStringToString(votingProposal),
			"opinion_analysis":   nullStringToString(opinionAnalysis),
			"facts_materials":    nullStringToString(factsMaterials),
			"proposer_id":        proposerID,
			"proposer_name":      proposerName,
			"submitter_id":       submitterID,
			"submitter_name":     submitterName,
			"deputy_id":          deputyID,
			"submission_targets": submissionTargets,
			"voting_date":        votingDate,
			"status":             status,
			"decision_history":   decisionHistory,
			"read_percentage":    readPercentage,
			"is_read":            isRead,
			"executor_id":        executorID,
			"created_at":         createdAt,
			"updated_at":         updatedAt,
		}

		// 查询议题的所有意见
		opinionRows, _ := db.Query(`SELECT o.id, o.content, o.category, o.parent_id, o.created_at, o.updated_at,
			o.user_id, u.nickname FROM opinions o LEFT JOIN users u ON o.user_id = u.id
			WHERE o.issue_id = $1 ORDER BY o.created_at`, issueID)
		defer opinionRows.Close()

		var opinions []gin.H
		for opinionRows.Next() {
			var oid int64
			var ocontent, category string
			var parentID *int64
			var ocreatedAt, oupdatedAt time.Time
			var userID int
			var author string

			opinionRows.Scan(&oid, &ocontent, &category, &parentID, &ocreatedAt, &oupdatedAt, &userID, &author)
			opinions = append(opinions, gin.H{
				"id":         oid,
				"content":    ocontent,
				"category":   category,
				"parent_id":  parentID,
				"created_at": ocreatedAt,
				"updated_at": oupdatedAt,
				"user_id":    userID,
				"author":     author,
			})
		}

		// 查询用户投票
		var userVote *string
		db.QueryRow(`SELECT vote FROM votes WHERE issue_id = $1 AND user_id = $2`, issueID, u.ID).Scan(&userVote)

		succ(c, gin.H{
			"issue":     issue,
			"opinions":  opinions,
			"user_vote": userVote,
		})
	}
}

// updateIssue 更新议题
func updateIssue(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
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
			Title             string  `json:"title" binding:"required"`
			Type              string  `json:"type" binding:"required"`
			Content           string  `json:"content" binding:"required"`
			VotingContent     string  `json:"voting_proposal"`
			VotingDate        string  `json:"voting_date" binding:"required"`
			IsEmergency       bool    `json:"is_emergency"`
			ProposerID        int     `json:"proposer_id" binding:"required"`
			OpinionAnalysis   *string `json:"opinion_analysis"`
			FactsMaterials    *string `json:"facts_materials"`
			SubmissionTargets string  `json:"submission_targets" binding:"required"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 验证提议人ID是否存在
		var proposerExists bool
		err = db.QueryRow(`SELECT EXISTS(SELECT 1 FROM users WHERE id = $1)`, req.ProposerID).Scan(&proposerExists)
		if err != nil || !proposerExists {
			fail(c, 400, "无效的提议人ID")
			return
		}

		// 检查议题是否存在且用户有权限编辑
		var submitterID int
		var status string
		err = db.QueryRow(`SELECT submitter_id, status FROM issues WHERE id = $1`, issueID).Scan(&submitterID, &status)
		if err == sql.ErrNoRows {
			fail(c, 404, "议题不存在")
			return
		}
		if err != nil {
			fail(c, 500, "查询失败")
			return
		}

		// 权限和状态验证
		if submitterID != u.ID {
			fail(c, 403, "无权编辑此议题")
			return
		}

		if status != "征求意见中" {
			fail(c, 400, "只能编辑征求意见中的议题")
			return
		}

		_, err = db.Exec(`UPDATE issues SET
			title = $1, type = $2, content = $3, voting_proposal = $4, voting_date = $5, is_emergency = $6,
			proposer_id = $7, opinion_analysis = $8, facts_materials = $9, submission_targets = $10,
			updated_at = $11
			WHERE id = $12`,
			req.Title, req.Type, req.Content, stringToNullString(req.VotingContent), req.VotingDate, req.IsEmergency,
			req.ProposerID,
			stringToNullString(stringPtrToString(req.OpinionAnalysis)),
			stringToNullString(stringPtrToString(req.FactsMaterials)),
			req.SubmissionTargets, time.Now(), issueID)

		if err != nil {
			log.Println("update issue err=", err)
			fail(c, 500, "更新失败")
			return
		}

		succ(c, gin.H{"message": "议题更新成功"})
	}
}

// deleteIssue 删除议题（包括所有关联数据）
func deleteIssue(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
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

		// 检查议题是否存在以及权限
		var proposerID int
		var submitterID int
		var status string
		err = db.QueryRow(`SELECT proposer_id, submitter_id, status FROM issues WHERE id = $1`, issueID).Scan(&proposerID, &submitterID, &status)
		if err == sql.ErrNoRows {
			fail(c, 404, "议题不存在")
			return
		}
		if err != nil {
			fail(c, 500, "查询失败")
			return
		}

		// 权限和状态验证
		if proposerID != u.ID && submitterID != u.ID {
			fail(c, 403, "无权删除此议题")
			return
		}

		if status != "征求意见中" {
			fail(c, 400, "只能删除征求意见中的议题")
			return
		}

		// 开始事务删除所有关联数据
		tx, err := db.Begin()
		if err != nil {
			fail(c, 500, "事务开始失败")
			return
		}
		defer tx.Rollback()

		// 按依赖关系顺序删除相关记录
		_, err = tx.Exec(`DELETE FROM opinions WHERE issue_id = $1`, issueID)
		if err != nil {
			fail(c, 500, "删除意见记录失败")
			return
		}

		_, err = tx.Exec(`DELETE FROM favorites WHERE issue_id = $1`, issueID)
		if err != nil {
			fail(c, 500, "删除收藏记录失败")
			return
		}

		_, err = tx.Exec(`DELETE FROM read_status WHERE issue_id = $1`, issueID)
		if err != nil {
			fail(c, 500, "删除已读记录失败")
			return
		}

		_, err = tx.Exec(`DELETE FROM attachments WHERE issue_id = $1`, issueID)
		if err != nil {
			fail(c, 500, "删除附件记录失败")
			return
		}

		_, err = tx.Exec(`DELETE FROM issue_marks WHERE issue_id = $1`, issueID)
		if err != nil {
			fail(c, 500, "删除标记记录失败")
			return
		}

		_, err = tx.Exec(`DELETE FROM vote_items WHERE issue_id = $1`, issueID)
		if err != nil {
			fail(c, 500, "删除表决项失败")
			return
		}

		// 最后删除议题本身
		_, err = tx.Exec(`DELETE FROM issues WHERE id = $1`, issueID)
		if err != nil {
			fail(c, 500, "删除议题失败")
			return
		}

		// 提交事务
		if err = tx.Commit(); err != nil {
			fail(c, 500, "事务提交失败")
			return
		}

		succ(c, gin.H{"message": "议题删除成功"})
	}
}

// ==============================
// 用户操作处理函数
// ==============================

// markAsRead 标记议题为已读
func markAsRead(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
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

		_, err = db.Exec(`INSERT INTO read_status(user_id, issue_id) VALUES($1,$2) ON CONFLICT DO NOTHING`, u.ID, issueID)

		if err != nil {
			log.Println("mark read err=", err)
			fail(c, 500, "操作失败")
			return
		}

		succ(c, gin.H{"message": "已标记为已读"})
	}
}

// toggleFavorite 收藏/取消收藏议题
func toggleFavorite(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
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
			Favorite bool `json:"favorite"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		if req.Favorite {
			_, err = db.Exec(`INSERT INTO favorites(user_id, issue_id) VALUES($1,$2) ON CONFLICT DO NOTHING`, u.ID, issueID)
		} else {
			_, err = db.Exec(`DELETE FROM favorites WHERE user_id = $1 AND issue_id = $2`, u.ID, issueID)
		}

		if err != nil {
			log.Println("favorite err=", err)
			fail(c, 500, "操作失败")
			return
		}

		succ(c, gin.H{"message": "操作成功"})
	}
}

// ==============================
// 管理功能处理函数
// ==============================

// getReadUsers 获取议题已读人员列表
func getReadUsers(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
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

		rows, err := db.Query(`
			SELECT u.nickname
			FROM read_status rs
			JOIN users u ON rs.user_id = u.id
			WHERE rs.issue_id = $1
			ORDER BY u.nickname`, issueID)

		if err != nil {
			log.Println("get read users err=", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		var users []gin.H
		for rows.Next() {
			var name string
			err := rows.Scan(&name)
			if err != nil {
				continue
			}
			users = append(users, gin.H{"name": name})
		}

		succ(c, gin.H{"users": users})
	}
}

// addManualRead 手动添加已读人员
func addManualRead(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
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
			UserName string `json:"user_name" binding:"required"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 获取用户ID
		var userID int
		err = db.QueryRow(`SELECT id FROM users WHERE nickname = $1`, req.UserName).Scan(&userID)
		if err == sql.ErrNoRows {
			fail(c, 400, "用户不存在")
			return
		}
		if err != nil {
			fail(c, 500, "查询失败")
			return
		}

		// 添加到已读状态（如果不存在）
		_, err = db.Exec(`INSERT INTO read_status(user_id, issue_id) VALUES($1, $2) ON CONFLICT DO NOTHING`, userID, issueID)
		if err != nil {
			log.Println("manual add read err=", err)
			fail(c, 500, "操作失败")
			return
		}

		succ(c, gin.H{"message": "已读人员添加成功"})
	}
}

// addManualOpinion 手动添加意见确定人员
func addManualOpinion(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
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
			UserName string `json:"user_name" binding:"required"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 获取用户ID
		var userID int
		err = db.QueryRow(`SELECT id FROM users WHERE nickname = $1`, req.UserName).Scan(&userID)
		if err == sql.ErrNoRows {
			fail(c, 400, "用户不存在")
			return
		}
		if err != nil {
			fail(c, 500, "查询失败")
			return
		}

		// 添加一个空的意见来表示意见确定
		_, err = db.Exec(`INSERT INTO opinions(issue_id, user_id, content, category, created_at, updated_at)
			VALUES($1, $2, '', '手动标记', $3, $3)`,
			issueID, userID, time.Now())

		if err != nil {
			log.Println("manual add opinion err=", err)
			fail(c, 500, "操作失败")
			return
		}

		succ(c, gin.H{"message": "意见确定人员添加成功"})
	}
}

// ==============================
// 标记管理处理函数
// ==============================

// setIssueMark 设置议题标记
func setIssueMark(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		issueID, err := strconv.ParseInt(issueIdStr, 10, 64)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}

		var req struct {
			Name  string `json:"name" binding:"required"`
			Value *int   `json:"value"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			log.Printf("setIssueMark 参数绑定失败: %v", err)
			fail(c, 400, "参数错误")
			return
		}

		// 验证mark名称
		validNames := map[string]bool{
			"talk_worthy": true,
			"vote_worthy": true,
		}
		if !validNames[req.Name] {
			fail(c, 400, "无效的标记名称")
			return
		}

		// 验证value
		if req.Value == nil {
			fail(c, 400, "标记值不能为空")
			return
		}
		if *req.Value != 0 && *req.Value != 1 {
			fail(c, 400, "标记值必须是0或1")
			return
		}

		// 验证议题存在
		var exists bool
		err = db.QueryRow(`SELECT EXISTS(SELECT 1 FROM issues WHERE id = $1)`, issueID).Scan(&exists)
		if err != nil || !exists {
			fail(c, 404, "议题不存在")
			return
		}

		// 使用UPSERT插入或更新标记
		_, err = db.Exec(`
			INSERT INTO issue_marks (issue_id, user_id, name, value, created_at)
			VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
			ON CONFLICT (issue_id, user_id, name)
			DO UPDATE SET value = EXCLUDED.value, created_at = CURRENT_TIMESTAMP`,
			issueID, u.ID, req.Name, *req.Value)

		if err != nil {
			log.Println("set issue mark err=", err)
			fail(c, 500, "设置标记失败")
			return
		}

		succ(c, gin.H{"message": "标记设置成功"})
	}
}

// getUserMarks 获取用户的标记
func getUserMarks(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		issueID, err := strconv.ParseInt(issueIdStr, 10, 64)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}

		// 查询用户的所有标记
		rows, err := db.Query(`
			SELECT name, value
			FROM issue_marks
			WHERE issue_id = $1 AND user_id = $2`,
			issueID, u.ID)

		if err != nil {
			log.Println("get user marks err=", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		marks := gin.H{
			"talk_worthy": nil,
			"vote_worthy": nil,
		}

		for rows.Next() {
			var name string
			var value int
			err := rows.Scan(&name, &value)
			if err != nil {
				continue
			}
			marks[name] = value
		}

		succ(c, gin.H{"marks": marks})
	}
}

// getIssueMarksStats 获取议题标记统计
func getIssueMarksStats(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		issueID, err := strconv.ParseInt(issueIdStr, 10, 64)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}

		// 查询talk_worthy统计
		var talkWorthy, talkNotWorthy int
		err = db.QueryRow(`
			SELECT
				COUNT(CASE WHEN value = 1 THEN 1 END) as worthy,
				COUNT(CASE WHEN value = 0 THEN 1 END) as not_worthy
			FROM issue_marks
			WHERE issue_id = $1 AND name = 'talk_worthy'`,
			issueID).Scan(&talkWorthy, &talkNotWorthy)

		if err != nil {
			log.Println("get talk_worthy stats err=", err)
			fail(c, 500, "查询失败")
			return
		}

		// 查询vote_worthy统计
		var voteWorthy, voteNotWorthy int
		err = db.QueryRow(`
			SELECT
				COUNT(CASE WHEN value = 1 THEN 1 END) as worthy,
				COUNT(CASE WHEN value = 0 THEN 1 END) as not_worthy
			FROM issue_marks
			WHERE issue_id = $1 AND name = 'vote_worthy'`,
			issueID).Scan(&voteWorthy, &voteNotWorthy)

		if err != nil {
			log.Println("get vote_worthy stats err=", err)
			fail(c, 500, "查询失败")
			return
		}

		stats := gin.H{
			"talk_worthy": gin.H{
				"worthy":     talkWorthy,
				"not_worthy": talkNotWorthy,
				"total":      talkWorthy + talkNotWorthy,
			},
			"vote_worthy": gin.H{
				"worthy":     voteWorthy,
				"not_worthy": voteNotWorthy,
				"total":      voteWorthy + voteNotWorthy,
			},
		}

		succ(c, gin.H{"stats": stats})
	}
}
