package issues

import (
	"database/sql"
	"encoding/json"
	"log"
	"strconv"
	"strings"
	"time"

	"go-task/internal/models"

	"github.com/gin-gonic/gin"
	"github.com/lib/pq"
)

// ==============================
// 投票管理处理函数
// ==============================

// calculateVoteResult 计算投票结果并更新状态
func calculateVoteResult(db *sql.DB, itemID int) error {
	// 获取投票配置
	var config models.VoteConfig
	err := db.QueryRow(`SELECT item_id, pass_condition FROM vote_configs WHERE item_id = $1`, itemID).Scan(&config.ItemID, &config.PassCondition)
	if err != nil {
		return err
	}

	// 获取投票统计
	rows, err := db.Query(`
		SELECT vo.id, vo.title, COUNT(vr.id) as votes
		FROM vote_options vo
		LEFT JOIN vote_records vr ON vo.option_seq = vr.option_seq AND vo.item_id = vr.item_id AND vr.item_id = $1
		WHERE vo.item_id = $1
		GROUP BY vo.id, vo.title
		ORDER BY votes DESC
	`, itemID)

	if err != nil {
		return err
	}
	defer rows.Close()

	var results []gin.H
	totalVotes := 0
	maxVotes := 0

	for rows.Next() {
		var optionID int
		var title string
		var votes int
		rows.Scan(&optionID, &title, &votes)

		results = append(results, gin.H{
			"option_id": optionID,
			"title":     title,
			"votes":     votes,
		})

		totalVotes += votes
		if votes > maxVotes {
			maxVotes = votes
		}
	}

	// 构建结果JSON
	resultJSON, _ := json.Marshal(gin.H{
		"total_votes": totalVotes,
		"results":     results,
		"max_votes":   maxVotes,
	})

	// 更新投票事项状态为判断结果中
	_, err = db.Exec(`
		UPDATE vote_items
		SET status = 'judge', result = $1, updated_at = CURRENT_TIMESTAMP
		WHERE id = $2
	`, string(resultJSON), itemID)

	return err
}

// RegisterVoteRoutes 注册投票系统路由
// api: Gin路由组
// db: 数据库连接
// getUser: 获取当前用户函数
// fail: 失败响应函数
// succ: 成功响应函数
func RegisterVoteRoutes(api *gin.RouterGroup, db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) {

	// ==============================
	// 投票事项管理
	// ==============================

	// 创建投票事项
	api.POST("/issues/:issueId/vote-items", createVoteItem(db, getUser, fail, succ))

	// 获取议题的投票事项列表
	api.GET("/issues/:issueId/vote-items", getVoteItems(db, getUser, fail, succ))

	// 更新投票事项
	api.PUT("/issues/:issueId/vote-items/:itemId", updateVoteItem(db, getUser, fail, succ))

	// 删除投票事项
	api.DELETE("/issues/:issueId/vote-items/:itemId", deleteVoteItem(db, getUser, fail, succ))

	// ==============================
	// 投票选项管理
	// ==============================

	// 创建投票选项
	api.POST("/issues/:issueId/vote-items/:itemId/options", createVoteOption(db, getUser, fail, succ))

	// 更新投票选项
	api.PUT("/issues/:issueId/vote-items/:itemId/options/:optionId", updateVoteOption(db, getUser, fail, succ))

	// 删除投票选项
	api.DELETE("/issues/:issueId/vote-items/:itemId/options/:optionId", deleteVoteOption(db, getUser, fail, succ))

	// ==============================
	// 投票配置管理
	// ==============================

	// 配置投票
	api.POST("/issues/:issueId/vote-items/:itemId/config", createVoteConfig(db, getUser, fail, succ))

	// 获取投票配置
	api.GET("/issues/:issueId/vote-items/:itemId/config", getVoteConfig(db, getUser, fail, succ))

	// ==============================
	// 投票记录管理
	// ==============================

	// 提交投票
	api.POST("/issues/:issueId/vote-items/:itemId/vote", submitVote(db, getUser, fail, succ))

	// 获取投票结果
	api.GET("/issues/:issueId/vote-items/:itemId/results", getVoteResults(db, getUser, fail, succ))

	// 获取用户投票
	api.GET("/issues/:issueId/vote-items/:itemId/user-vote", getUserVote(db, getUser, fail, succ))

	// 手动截至投票
	api.POST("/issues/:issueId/vote-items/:itemId/close", closeVoteManually(db, getUser, fail, succ))

	// 完成投票结果判断
	api.POST("/issues/:issueId/vote-items/:itemId/judge", completeVoteJudgment(db, getUser, fail, succ))
}

// createVoteItem 创建投票事项
func createVoteItem(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		issueID, err := strconv.Atoi(issueIdStr)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}

		var req struct {
			Title   string `json:"title"`
			Content string `json:"content"`
			Type    string `json:"type"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 检查议题存在
		var exists bool
		err = db.QueryRow(`SELECT EXISTS(SELECT 1 FROM issues WHERE id = $1)`, issueID).Scan(&exists)
		if err != nil || !exists {
			fail(c, 404, "议题不存在")
			return
		}

		// 默认类型
		if req.Type == "" {
			req.Type = "single"
		}

		res, err := db.Exec(`INSERT INTO vote_items(issue_id, title, content, type, status, created_by, updated_by, created_at, updated_at)
			VALUES($1,$2,$3,$4,'draft',$5,$5,$6,$6)`,
			issueID, req.Title, req.Content, req.Type, u.ID, time.Now())

		if err != nil {
			log.Println("create vote item err=", err)
			fail(c, 500, "创建失败")
			return
		}

		itemID, _ := res.LastInsertId()
		succ(c, gin.H{"id": itemID})
	}
}

// getVoteItems 获取投票事项列表
func getVoteItems(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		issueID, err := strconv.Atoi(issueIdStr)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}

		rows, err := db.Query(`
			SELECT vi.id, vi.title, vi.content, vi.type, vi.status, vi.result, vi.created_at, vi.updated_at,
				   vc.deadline_at, vc.allow_abstain, vc.require_reason
			FROM vote_items vi
			LEFT JOIN vote_configs vc ON vi.id = vc.item_id
			WHERE vi.issue_id = $1
			ORDER BY vi.created_at`, issueID)

		if err != nil {
			log.Println("get vote items err=", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		var items []gin.H
		for rows.Next() {
			var item models.VoteItem
			var deadline *time.Time
			var allowAbstain *bool
			var requireReason *bool

			var result *string
			err := rows.Scan(&item.ID, &item.Title, &item.Content, &item.Type, &item.Status, &result,
				&item.CreatedAt, &item.UpdatedAt, &deadline, &allowAbstain, &requireReason)
			if err != nil {
				log.Printf("Scan error: %v", err)
				continue
			}

			// 获取选项
			optionRows, _ := db.Query(`SELECT id, item_id, option_seq, title, content FROM vote_options WHERE item_id = $1 ORDER BY option_seq`, item.ID)
			var options []models.VoteOption
			if optionRows != nil {
				defer optionRows.Close()
				for optionRows.Next() {
					var opt models.VoteOption
					optionRows.Scan(&opt.ID, &opt.ItemID, &opt.OptionSeq, &opt.Title, &opt.Content)
					options = append(options, opt)
				}
			}

			items = append(items, gin.H{
				"id":             item.ID,
				"title":          item.Title,
				"content":        item.Content,
				"type":           item.Type,
				"status":         item.Status,
				"result":         result,
				"created_at":     item.CreatedAt,
				"updated_at":     item.UpdatedAt,
				"deadline_at":    deadline,
				"allow_abstain":  allowAbstain,
				"require_reason": requireReason,
				"options":        options,
			})
		}

		succ(c, gin.H{"vote_items": items})
	}
}

// updateVoteItem 更新投票事项
func updateVoteItem(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		itemIdStr := c.Param("itemId")
		issueID, err := strconv.Atoi(issueIdStr)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		var req struct {
			Title   string `json:"title"`
			Content string `json:"content"`
			Type    string `json:"type"`
			Status  string `json:"status"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 设置默认状态
		if req.Status == "" {
			req.Status = "draft"
		}

		// 验证状态值
		validStatuses := map[string]bool{
			"draft": true, "valid": true, "judge": true, "passed": true, "failed": true, "deferred": true, "cancelled": true,
		}
		if !validStatuses[req.Status] {
			fail(c, 400, "无效状态值")
			return
		}

		// 检查权限
		var createdBy int
		err = db.QueryRow(`SELECT created_by FROM vote_items WHERE id = $1 AND issue_id = $2`, itemID, issueID).Scan(&createdBy)
		if err != nil {
			fail(c, 404, "投票事项不存在")
			return
		}
		if createdBy != u.ID {
			fail(c, 403, "无权更新")
			return
		}

		_, err = db.Exec(`UPDATE vote_items SET title = $1, content = $2, type = $3, status = $4, updated_by = $5, updated_at = $6 WHERE id = $7`,
			req.Title, req.Content, req.Type, req.Status, u.ID, time.Now(), itemID)

		if err != nil {
			log.Println("update vote item err=", err)
			fail(c, 500, "更新失败")
			return
		}

		succ(c, gin.H{"message": "更新成功"})
	}
}

// deleteVoteItem 删除投票事项
func deleteVoteItem(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		itemIdStr := c.Param("itemId")
		issueID, err := strconv.Atoi(issueIdStr)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		// 检查权限
		var createdBy int
		err = db.QueryRow(`SELECT created_by FROM vote_items WHERE id = $1 AND issue_id = $2`, itemID, issueID).Scan(&createdBy)
		if err != nil {
			fail(c, 404, "投票事项不存在")
			return
		}
		if createdBy != u.ID {
			fail(c, 403, "无权删除")
			return
		}

		_, err = db.Exec(`DELETE FROM vote_items WHERE id = $1`, itemID)

		if err != nil {
			log.Println("delete vote item err=", err)
			fail(c, 500, "删除失败")
			return
		}

		succ(c, gin.H{"message": "删除成功"})
	}
}

// createVoteOption 创建投票选项
func createVoteOption(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		itemIdStr := c.Param("itemId")
		issueID, err := strconv.Atoi(issueIdStr)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		var req struct {
			Title   string `json:"title"`
			Content string `json:"content"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 检查投票事项存在且用户有权限
		var createdBy int
		var status string
		err = db.QueryRow(`SELECT created_by, status FROM vote_items WHERE id = $1 AND issue_id = $2`, itemID, issueID).Scan(&createdBy, &status)
		if err != nil {
			fail(c, 404, "投票事项不存在")
			return
		}
		if createdBy != u.ID {
			fail(c, 403, "无权添加选项")
			return
		}
		if status != "draft" {
			fail(c, 400, "只能在起草状态下添加选项")
			return
		}

		// 获取下一个option_seq
		var maxSeq int
		err = db.QueryRow(`SELECT COALESCE(MAX(option_seq), 0) FROM vote_options WHERE item_id = $1`, itemID).Scan(&maxSeq)
		if err != nil {
			log.Println("get max option_seq err=", err)
			fail(c, 500, "查询失败")
			return
		}
		nextSeq := maxSeq + 1

		res, err := db.Exec(`INSERT INTO vote_options(item_id, option_seq, title, content) VALUES($1,$2,$3,$4)`,
			itemID, nextSeq, req.Title, req.Content)

		if err != nil {
			log.Println("create vote option err=", err)
			fail(c, 500, "创建失败")
			return
		}

		optionID, _ := res.LastInsertId()
		succ(c, gin.H{"id": optionID})
	}
}

// updateVoteOption 更新投票选项
func updateVoteOption(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		optionIdStr := c.Param("optionId")
		issueID, err := strconv.Atoi(issueIdStr)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}
		optionID, err := strconv.Atoi(optionIdStr)
		if err != nil {
			fail(c, 400, "无效选项ID")
			return
		}

		var req struct {
			Title   string `json:"title"`
			Content string `json:"content"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 检查权限
		var createdBy int
		var status string
		err = db.QueryRow(`SELECT vi.created_by, vi.status FROM vote_options vo JOIN vote_items vi ON vo.item_id = vi.id WHERE vo.id = $1 AND vi.issue_id = $2`, optionID, issueID).Scan(&createdBy, &status)
		if err != nil {
			fail(c, 404, "选项不存在")
			return
		}
		if createdBy != u.ID {
			fail(c, 403, "无权更新")
			return
		}
		if status != "draft" {
			fail(c, 400, "只能在起草状态下更新选项")
			return
		}

		_, err = db.Exec(`UPDATE vote_options SET title = $1, content = $2 WHERE id = $3`,
			req.Title, req.Content, optionID)

		if err != nil {
			log.Println("update vote option err=", err)
			fail(c, 500, "更新失败")
			return
		}

		succ(c, gin.H{"message": "更新成功"})
	}
}

// deleteVoteOption 删除投票选项
func deleteVoteOption(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		issueIdStr := c.Param("issueId")
		optionIdStr := c.Param("optionId")
		issueID, err := strconv.Atoi(issueIdStr)
		if err != nil {
			fail(c, 400, "无效议题ID")
			return
		}
		optionID, err := strconv.Atoi(optionIdStr)
		if err != nil {
			fail(c, 400, "无效选项ID")
			return
		}

		// 检查权限
		var createdBy int
		var status string
		err = db.QueryRow(`SELECT vi.created_by, vi.status FROM vote_options vo JOIN vote_items vi ON vo.item_id = vi.id WHERE vo.id = $1 AND vi.issue_id = $2`, optionID, issueID).Scan(&createdBy, &status)
		if err != nil {
			fail(c, 404, "选项不存在")
			return
		}
		if createdBy != u.ID {
			fail(c, 403, "无权删除")
			return
		}
		if status != "draft" {
			fail(c, 400, "只能在起草状态下删除选项")
			return
		}

		_, err = db.Exec(`DELETE FROM vote_options WHERE id = $1`, optionID)

		if err != nil {
			log.Println("delete vote option err=", err)
			fail(c, 500, "删除失败")
			return
		}

		succ(c, gin.H{"message": "删除成功"})
	}
}

// createVoteConfig 配置投票
func createVoteConfig(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		itemIdStr := c.Param("itemId")
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		var req struct {
			CountsVisibleTime string    `json:"counts_visible_time"`
			DetailVisibleTime string    `json:"detail_visible_time"`
			DeadlineAt        time.Time `json:"deadline_at"`
			ModifyLimit       int       `json:"modify_limit"`
			AllowAbstain      bool      `json:"allow_abstain"`
			RequireReason     bool      `json:"require_reason"`
			PassCondition     string    `json:"pass_condition"`
			TargetCount       int       `json:"target_count"`
			MinChoices        int       `json:"min_choices"`
			MaxChoices        int       `json:"max_choices"`
			RolesDefine       string    `json:"roles_define"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 检查权限
		var createdBy int
		err = db.QueryRow(`SELECT created_by FROM vote_items WHERE id = $1`, itemID).Scan(&createdBy)
		if err != nil {
			fail(c, 404, "投票事项不存在")
			return
		}
		if createdBy != u.ID {
			fail(c, 403, "无权配置")
			return
		}

		_, err = db.Exec(`INSERT INTO vote_configs(item_id, counts_visible_time, detail_visible_time, created_at, created_by, deadline_at, modify_limit, allow_abstain, require_reason, pass_condition, target_count, min_choices, max_choices, roles_define)
			VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
			ON CONFLICT (item_id) DO UPDATE SET
			counts_visible_time = EXCLUDED.counts_visible_time,
			detail_visible_time = EXCLUDED.detail_visible_time,
			deadline_at = EXCLUDED.deadline_at,
			modify_limit = EXCLUDED.modify_limit,
			allow_abstain = EXCLUDED.allow_abstain,
			require_reason = EXCLUDED.require_reason,
			pass_condition = EXCLUDED.pass_condition,
			target_count = EXCLUDED.target_count,
			min_choices = EXCLUDED.min_choices,
			max_choices = EXCLUDED.max_choices,
			roles_define = EXCLUDED.roles_define`,
			itemID, req.CountsVisibleTime, req.DetailVisibleTime, time.Now(), u.ID, req.DeadlineAt, req.ModifyLimit, req.AllowAbstain, req.RequireReason, req.PassCondition, req.TargetCount, req.MinChoices, req.MaxChoices, req.RolesDefine)

		if err != nil {
			log.Println("create vote config err=", err)
			fail(c, 500, "配置失败")
			return
		}

		// 若已有投票记录则删除该表决项所有记录
		_, err = db.Exec(`DELETE FROM vote_records WHERE item_id = $1`, itemID)
		if err != nil {
			log.Println("delete vote records err=", err)
			fail(c, 500, "删除投票记录失败")
			return
		}

		// 更新投票事项状态为 'valid'
		_, err = db.Exec(`UPDATE vote_items SET status = 'valid', updated_by = $1, updated_at = $2 WHERE id = $3`,
			u.ID, time.Now(), itemID)

		if err != nil {
			log.Println("update vote item status err=", err)
			fail(c, 500, "状态更新失败")
			return
		}

		succ(c, gin.H{"message": "配置成功"})
	}
}

// getVoteConfig 获取投票配置
func getVoteConfig(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		itemIdStr := c.Param("itemId")
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		var config models.VoteConfig
		err = db.QueryRow(`SELECT item_id, counts_visible_time, detail_visible_time, created_at, created_by, deadline_at, modify_limit, allow_abstain, require_reason, pass_condition, target_count, min_choices, max_choices, roles_define
			FROM vote_configs WHERE item_id = $1`, itemID).Scan(
			&config.ItemID, &config.CountsVisibleTime, &config.DetailVisibleTime, &config.CreatedAt, &config.CreatedBy, &config.DeadlineAt,
			&config.ModifyLimit, &config.AllowAbstain, &config.RequireReason, &config.PassCondition, &config.TargetCount, &config.MinChoices, &config.MaxChoices, &config.RolesDefine)

		if err != nil {
			fail(c, 404, "配置不存在")
			return
		}

		succ(c, gin.H{"config": config})
	}
}

// submitVote 提交投票
func submitVote(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		itemIdStr := c.Param("itemId")
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		var req struct {
			OptionID  int        `json:"option_id"`  // 单选时使用
			Value     string     `json:"value"`      // 单选时使用
			OptionIDs []int      `json:"option_ids"` // 多选时使用
			Votes     []struct { // multi_unlimited时使用
				OptionID int    `json:"option_id"`
				Value    string `json:"value"`
			} `json:"votes"`
			Reason string `json:"reason"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 获取投票事项类型
		var itemType string
		err = db.QueryRow(`SELECT type FROM vote_items WHERE id = $1`, itemID).Scan(&itemType)
		if err != nil {
			fail(c, 404, "投票事项不存在")
			return
		}

		// 根据投票类型处理
		if itemType == "multi_unlimited" {
			// multi_unlimited: 删除用户之前的投票记录，然后批量插入新记录
			_, err = db.Exec(`DELETE FROM vote_records WHERE item_id = $1 AND role_id = $2`, itemID, u.ID)
			if err != nil {
				log.Printf("删除旧投票记录失败: %v", err)
				fail(c, 500, "服务器错误")
				return
			}

			// 批量插入新的投票记录
			for _, vote := range req.Votes {
				var optionSeq int
				err = db.QueryRow(`SELECT option_seq FROM vote_options WHERE id = $1 AND item_id = $2`, vote.OptionID, itemID).Scan(&optionSeq)
				if err != nil {
					log.Printf("获取选项信息失败: %v", err)
					fail(c, 400, "无效选项")
					return
				}

				_, err = db.Exec(`INSERT INTO vote_records(item_id, role_id, option_seq, value, reason, created_at, updated_at)
					VALUES($1,$2,$3,$4,$5,$6,$6)`,
					itemID, u.ID, optionSeq, vote.Value, req.Reason, time.Now())
				if err != nil {
					log.Printf("插入投票记录失败: %v", err)
					fail(c, 500, "投票失败")
					return
				}
			}
		} else if itemType == "single" {
			// 单选处理
			var optionSeq int
			if req.Value == "abstain" {
				// 弃权选项
				optionSeq = 0
			} else {
				var itemIDCheck int
				err = db.QueryRow(`SELECT item_id, option_seq FROM vote_options WHERE id = $1`, req.OptionID).Scan(&itemIDCheck, &optionSeq)
				if err != nil || itemIDCheck != itemID {
					fail(c, 400, "无效选项")
					return
				}
			}

			// 检查是否已投票，如果已投票则更新，否则插入
			var existingID int
			err = db.QueryRow(`SELECT id FROM vote_records WHERE item_id = $1 AND role_id = $2`, itemID, u.ID).Scan(&existingID)
			if err != nil {
				if err != sql.ErrNoRows {
					log.Printf("检查投票状态失败: %v", err)
					fail(c, 500, "服务器错误")
					return
				}
				// 未投票
				existingID = 0
			}

			if existingID > 0 {
				// 已投票，更新现有记录
				_, err = db.Exec(`UPDATE vote_records SET option_seq = $1, value = $2, reason = $3, updated_at = $4 WHERE id = $5`,
					optionSeq, req.Value, req.Reason, time.Now(), existingID)
			} else {
				// 未投票，插入新记录
				_, err = db.Exec(`INSERT INTO vote_records(item_id, role_id, option_seq, value, reason, created_at, updated_at)
					VALUES($1,$2,$3,$4,$5,$6,$6)`,
					itemID, u.ID, optionSeq, req.Value, req.Reason, time.Now())
			}
		} else {
			// 其他多选类型处理（暂时使用单选逻辑）
			var optionSeq int
			if req.Value == "abstain" {
				optionSeq = 0
			} else {
				var itemIDCheck int
				err = db.QueryRow(`SELECT item_id, option_seq FROM vote_options WHERE id = $1`, req.OptionID).Scan(&itemIDCheck, &optionSeq)
				if err != nil || itemIDCheck != itemID {
					fail(c, 400, "无效选项")
					return
				}
			}

			// 删除用户之前的投票记录（如果有）
			_, err = db.Exec(`DELETE FROM vote_records WHERE item_id = $1 AND role_id = $2`, itemID, u.ID)
			if err != nil {
				log.Printf("删除旧投票记录失败: %v", err)
				fail(c, 500, "服务器错误")
				return
			}

			// 插入新记录
			_, err = db.Exec(`INSERT INTO vote_records(item_id, role_id, option_seq, value, reason, created_at, updated_at)
				VALUES($1,$2,$3,$4,$5,$6,$6)`,
				itemID, u.ID, optionSeq, req.Value, req.Reason, time.Now())
		}

		if err != nil {
			log.Println("submit vote err=", err)
			fail(c, 500, "投票失败")
			return
		}

		succ(c, gin.H{"message": "投票成功"})
	}
}

// getEligibleUsers 获取符合票权条件的用户列表
func getEligibleUsers(db *sql.DB, rolesDefine string) ([]gin.H, error) {
	if rolesDefine == "" {
		// 如果没有定义票权范围，默认所有活跃用户
		rows, err := db.Query(`SELECT id, nickname, role, status FROM users WHERE status IS NULL OR status != '禁用' ORDER BY id`)
		if err != nil {
			return nil, err
		}
		defer rows.Close()

		var users []gin.H
		for rows.Next() {
			var id int
			var nickname, role, status *string
			rows.Scan(&id, &nickname, &role, &status)
			users = append(users, gin.H{
				"id":       id,
				"nickname": nickname,
				"role":     role,
				"status":   status,
			})
		}
		return users, nil
	}

	// 解析票权条件
	conditions := strings.Split(rolesDefine, "&&")
	containsCoreMember := false
	hasFormalMember := false
	hasOffline := false

	for _, condition := range conditions {
		condition = strings.TrimSpace(condition)
		switch condition {
		case "核心成员":
			containsCoreMember = true
		case "成为正式成员":
			hasFormalMember = true
		case "线下已7天":
			hasOffline = true
		default:
			// 未知条件，跳过
			continue
		}
	}

	// 根据是否包含"核心成员"构建不同的查询
	var query string
	if containsCoreMember {
		// 条件：成员权限是核心成员 或 成员权限是正式成员且成员状态是线下
		query = `SELECT id, nickname, role, status FROM users WHERE (role = '核心成员') OR (role = '正式成员' AND status = '线下')`
	} else {
		// 条件：成员权限是核心成员或正式成员 且 成员状态是线下
		if hasFormalMember && hasOffline {
			query = `SELECT id, nickname, role, status FROM users WHERE (role = '核心成员' OR role = '正式成员') AND status = '线下'`
		} else if hasFormalMember {
			query = `SELECT id, nickname, role, status FROM users WHERE role = '核心成员' OR role = '正式成员'`
		} else if hasOffline {
			query = `SELECT id, nickname, role, status FROM users WHERE status = '线下'`
		} else {
			// 没有有效条件
			query = `SELECT id, nickname, role, status FROM users WHERE status IS NULL OR status != '禁用'`
		}
	}

	rows, err := db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []gin.H
	for rows.Next() {
		var id int
		var nickname, role, status *string
		rows.Scan(&id, &nickname, &role, &status)
		users = append(users, gin.H{
			"id":       id,
			"nickname": nickname,
			"role":     role,
			"status":   status,
		})
	}

	return users, nil
}

// calculateEligibleVoters 计算符合票权条件的用户数量
func calculateEligibleVoters(db *sql.DB, rolesDefine string) (int, error) {
	if rolesDefine == "" {
		// 如果没有定义票权范围，默认所有用户都有票权
		var count int
		err := db.QueryRow(`SELECT COUNT(*) FROM users WHERE status IS NULL OR status != '禁用'`).Scan(&count)
		return count, err
	}

	// 解析票权条件
	conditions := strings.Split(rolesDefine, "&&")
	containsCoreMember := false
	hasFormalMember := false
	hasOffline := false

	for _, condition := range conditions {
		condition = strings.TrimSpace(condition)
		switch condition {
		case "核心成员":
			containsCoreMember = true
		case "成为正式成员":
			hasFormalMember = true
		case "线下已7天":
			hasOffline = true
		default:
			// 未知条件，跳过
			continue
		}
	}

	// 根据是否包含"核心成员"构建不同的条件
	var query string
	if containsCoreMember {
		// 条件：成员权限是核心成员 或 成员权限是正式成员且成员状态是线下
		query = `SELECT COUNT(*) FROM users WHERE (role = '核心成员') OR (role = '正式成员' AND status = '线下')`
	} else {
		// 条件：成员权限是核心成员或正式成员 且 成员状态是线下
		if hasFormalMember && hasOffline {
			query = `SELECT COUNT(*) FROM users WHERE (role = '核心成员' OR role = '正式成员') AND status = '线下'`
		} else if hasFormalMember {
			query = `SELECT COUNT(*) FROM users WHERE role = '核心成员' OR role = '正式成员'`
		} else if hasOffline {
			query = `SELECT COUNT(*) FROM users WHERE status = '线下'`
		} else {
			// 没有有效条件
			query = `SELECT COUNT(*) FROM users WHERE status IS NULL OR status != '禁用'`
		}
	}

	var count int
	err := db.QueryRow(query).Scan(&count)
	return count, err
}

// getVoteResults 获取投票结果
func getVoteResults(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		itemIdStr := c.Param("itemId")
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		// 获取投票事项信息和配置
		var item models.VoteItem
		var rolesDefine *string
		err = db.QueryRow(`
			SELECT vi.id, vi.title, vc.roles_define
			FROM vote_items vi
			LEFT JOIN vote_configs vc ON vi.id = vc.item_id
			WHERE vi.id = $1`, itemID).Scan(&item.ID, &item.Title, &rolesDefine)
		if err != nil {
			fail(c, 404, "投票事项不存在")
			return
		}

		// 计算总票权人数和获取票权人列表
		var totalEligible int
		var eligibleUsers []gin.H
		if rolesDefine != nil {
			totalEligible, err = calculateEligibleVoters(db, *rolesDefine)
			if err != nil {
				log.Printf("计算票权人数失败: %v", err)
				totalEligible = 0
			}

			// 获取符合条件的用户列表
			eligibleUsers, err = getEligibleUsers(db, *rolesDefine)
			if err != nil {
				log.Printf("获取票权人列表失败: %v", err)
				eligibleUsers = []gin.H{}
			}
		} else {
			totalEligible = 0
			eligibleUsers = []gin.H{}
		}

		// 获取总投票数
		var totalVotes int
		db.QueryRow(`SELECT COUNT(DISTINCT role_id) FROM vote_records WHERE item_id = $1`, itemID).Scan(&totalVotes)

		// 获取选项和票数
		rows, err := db.Query(`
			SELECT vo.id, vo.title, COUNT(vr.id) as votes
			FROM vote_options vo
			LEFT JOIN vote_records vr ON vo.option_seq = vr.option_seq AND vo.item_id = vr.item_id AND vr.item_id = $1
			WHERE vo.item_id = $1
			GROUP BY vo.id, vo.title
			ORDER BY votes DESC`, itemID)

		if err != nil {
			log.Println("get vote results err=", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		var results []gin.H
		var maxVotes = 0
		for rows.Next() {
			var optionID int
			var title string
			var votes int
			rows.Scan(&optionID, &title, &votes)
			results = append(results, gin.H{
				"option_id": optionID,
				"title":     title,
				"votes":     votes,
			})
			if votes > maxVotes {
				maxVotes = votes
			}
		}

		// 如果允许弃权，添加弃权票数
		var config models.VoteConfig
		err = db.QueryRow(`SELECT allow_abstain FROM vote_configs WHERE item_id = $1`, itemID).Scan(&config.AllowAbstain)
		if err == nil && config.AllowAbstain {
			var abstainVotes int
			db.QueryRow(`SELECT COUNT(*) FROM vote_records WHERE item_id = $1 AND option_seq = 0`, itemID).Scan(&abstainVotes)
			results = append(results, gin.H{
				"option_id": 0, // 特殊ID表示弃权
				"title":     "弃权",
				"votes":     abstainVotes,
			})
			if abstainVotes > maxVotes {
				maxVotes = abstainVotes
			}
		}

		// 计算参与率
		participationRate := 0.0
		if totalEligible > 0 {
			participationRate = float64(totalVotes) / float64(totalEligible)
		}

		response := gin.H{
			"results":            results,
			"total_votes":        totalVotes,
			"total_eligible":     totalEligible,
			"participation_rate": participationRate,
			"max_votes":          maxVotes,
			"eligible_users":     eligibleUsers,
		}

		succ(c, response)
	}
}

// closeVoteManually 手动截至投票
func closeVoteManually(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		itemIdStr := c.Param("itemId")
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		// 检查权限：只有创建者可以手动截至投票
		var createdBy int
		err = db.QueryRow(`SELECT created_by FROM vote_items WHERE id = $1`, itemID).Scan(&createdBy)
		if err != nil {
			fail(c, 404, "投票事项不存在")
			return
		}
		if createdBy != u.ID {
			fail(c, 403, "无权手动截至投票")
			return
		}

		// 检查状态：只有valid状态的投票才能手动截至
		var currentStatus string
		var rolesDefine string
		err = db.QueryRow(`SELECT status, roles_define FROM vote_items vi LEFT JOIN vote_configs vc ON vi.id = vc.item_id WHERE vi.id = $1`, itemID).Scan(&currentStatus, &rolesDefine)
		if err != nil {
			fail(c, 500, "查询状态失败")
			return
		}
		if currentStatus != "valid" {
			fail(c, 400, "只有进行中的投票才能手动截至")
			return
		}

		// 获取并保存票权用户列表到roles_ids
		eligibleUsers, err := getEligibleUsers(db, rolesDefine)
		if err != nil {
			log.Printf("获取票权用户失败: %v", err)
			fail(c, 500, "获取票权用户失败")
			return
		}

		// 提取用户ID列表
		var roleIDs []int
		for _, user := range eligibleUsers {
			if id, ok := user["id"].(int); ok {
				roleIDs = append(roleIDs, id)
			}
		}

		// 更新vote_items的roles_ids字段
		_, err = db.Exec(`UPDATE vote_items SET roles_ids = $1 WHERE id = $2`, pq.Array(roleIDs), itemID)
		if err != nil {
			log.Printf("保存票权用户失败: %v", err)
			fail(c, 500, "保存票权用户失败")
			return
		}

		// 计算并保存结果
		err = calculateVoteResult(db, itemID)
		if err != nil {
			log.Printf("手动截至投票计算结果失败(item_id=%d): %v", itemID, err)
			fail(c, 500, "计算结果失败")
			return
		}

		succ(c, gin.H{"message": "投票已手动截至，进入判断结果阶段"})
	}
}

// completeVoteJudgment 完成投票结果判断
func completeVoteJudgment(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		itemIdStr := c.Param("itemId")
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		// 检查权限：只有创建者可以完成判断
		var createdBy int
		err = db.QueryRow(`SELECT created_by FROM vote_items WHERE id = $1`, itemID).Scan(&createdBy)
		if err != nil {
			fail(c, 404, "投票事项不存在")
			return
		}
		if createdBy != u.ID {
			fail(c, 403, "无权完成判断")
			return
		}

		// 检查状态：只有judge状态的投票才能完成判断
		var currentStatus string
		err = db.QueryRow(`SELECT status FROM vote_items WHERE id = $1`, itemID).Scan(&currentStatus)
		if err != nil {
			fail(c, 500, "查询状态失败")
			return
		}
		if currentStatus != "judge" {
			fail(c, 400, "只有判断结果中的投票才能完成判断")
			return
		}

		// 获取请求参数
		var req struct {
			Judgment   string `json:"judgment" binding:"required"` // "passed", "failed", "deferred"
			ResultText string `json:"result_text"`                 // 可选的详细结果文本
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 验证判断结果
		validJudgments := map[string]bool{
			"passed":   true,
			"failed":   true,
			"deferred": true,
		}
		if !validJudgments[req.Judgment] {
			fail(c, 400, "无效的判断结果")
			return
		}

		// 构建更新SQL
		var updateSQL string
		var params []interface{}

		if req.ResultText != "" {
			// 如果提供了结果文本，则更新result字段
			updateSQL = `
				UPDATE vote_items
				SET status = $1, result = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP
				WHERE id = $4
			`
			params = []interface{}{req.Judgment, req.ResultText, u.ID, itemID}
		} else {
			// 否则只更新状态
			updateSQL = `
				UPDATE vote_items
				SET status = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
				WHERE id = $3
			`
			params = []interface{}{req.Judgment, u.ID, itemID}
		}

		// 更新投票事项状态
		_, err = db.Exec(updateSQL, params...)

		if err != nil {
			log.Printf("完成判断更新状态失败(item_id=%d): %v", itemID, err)
			fail(c, 500, "更新状态失败")
			return
		}

		succ(c, gin.H{"message": "判断结果已确认"})
	}
}

// getUserVote 获取用户投票
func getUserVote(db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		itemIdStr := c.Param("itemId")
		itemID, err := strconv.Atoi(itemIdStr)
		if err != nil {
			fail(c, 400, "无效投票事项ID")
			return
		}

		// 获取投票事项类型
		var itemType string
		err = db.QueryRow(`SELECT type FROM vote_items WHERE id = $1`, itemID).Scan(&itemType)
		if err != nil {
			fail(c, 404, "投票事项不存在")
			return
		}

		// 获取用户的投票记录
		rows, err := db.Query(`
			SELECT vr.id, vr.item_id, vr.role_id, vr.option_seq, vr.value, vr.reason, vr.created_at,
				   vo.title as option_title
			FROM vote_records vr
			LEFT JOIN vote_options vo ON vr.item_id = vo.item_id AND vr.option_seq = vo.option_seq
			WHERE vr.item_id = $1 AND vr.role_id = $2
			ORDER BY vr.created_at
		`, itemID, u.ID)

		if err != nil {
			log.Printf("获取用户投票失败: %v", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		var votes []gin.H
		for rows.Next() {
			var vote models.VoteRecord
			var optionTitle *string
			err := rows.Scan(&vote.ID, &vote.ItemID, &vote.RoleID, &vote.OptionSeq, &vote.Value, &vote.Reason, &vote.CreatedAt, &optionTitle)
			if err != nil {
				log.Printf("扫描投票记录失败: %v", err)
				continue
			}

			var finalOptionTitle string
			if vote.OptionSeq == 0 {
				finalOptionTitle = "弃权"
			} else if optionTitle != nil {
				finalOptionTitle = *optionTitle
			} else {
				finalOptionTitle = "未知选项"
			}

			votes = append(votes, gin.H{
				"option_seq":   vote.OptionSeq,
				"option_title": finalOptionTitle,
				"value":        vote.Value,
				"reason":       vote.Reason,
				"created_at":   vote.CreatedAt,
			})
		}

		if len(votes) == 0 {
			// 用户未投票
			succ(c, gin.H{"voted": false})
			return
		}

		if itemType == "multi_unlimited" {
			// multi_unlimited: 返回所有投票记录
			succ(c, gin.H{
				"voted": true,
				"votes": votes,
			})
		} else {
			// 其他类型：返回第一条记录
			succ(c, gin.H{
				"voted": true,
				"vote":  votes[0],
			})
		}
	}
}
