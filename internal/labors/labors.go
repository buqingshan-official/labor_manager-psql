package labors

import (
	"database/sql"
	"fmt"
	"log"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"go-task/internal/models"

	"github.com/gin-gonic/gin"
)

func normalizeMySQLDatetime(iso string) (string, error) {
	t, err := time.Parse(time.RFC3339, iso) // 解析 ISO-8601
	if err != nil {
		return "", err
	}
	return t.Format("2006-01-02 15:04:05"), nil // 输出 MySQL 格式
}

// 防止路径穿越，统一放在 uploads/ 目录
func safeDeleteFile(path string) error {
	if path == "" || filepath.IsAbs(path) {
		return nil
	}
	return os.Remove(filepath.Join("uploads", filepath.Clean(path)))
}

// ---------- 路由 ----------
func RegisterLaborRoutes(r *gin.RouterGroup, db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) {
	// labors
	r.GET("/labors", func(c *gin.Context) {
		if getUser(c) == nil {
			fail(c, 401, "未登录")
			return
		}

		// 1. 解析时间段参数（与 PHP 完全一致）
		id := c.Query("id")
		start := c.Query("start_dt")
		end := c.Query("end_dt")
		wechat := c.Query("wechat")
		isOvertimeStr := c.Query("is_overtime")
		limitStr := c.Query("limit")
		limit := 0
		if v, err := strconv.Atoi(limitStr); err == nil && v > 0 {
			limit = v
		}

		// 2. 组装 WHERE 子句
		var (
			whereParts []string
			params     []interface{}
			idx        = 1 // psql 参数占位符
		)
		// where id =
		if id != "" {
			whereParts = append(whereParts, `l.id = $`+strconv.Itoa(idx))
			params = append(params, id)
			idx++
		}
		// 时间段条件
		if start != "" && end != "" {
			// 包含“跨段、完全在内、边界在内”的所有记录
			whereParts = append(whereParts,
				`((l.start_at BETWEEN $`+strconv.Itoa(idx)+` AND $`+strconv.Itoa(idx+1)+`) OR
			  (l.end_at   BETWEEN $`+strconv.Itoa(idx+2)+` AND $`+strconv.Itoa(idx+3)+`) OR
			  (l.start_at < $`+strconv.Itoa(idx+4)+` AND l.end_at > $`+strconv.Itoa(idx+5)+`))`)
			params = append(params, start, end, start, end, start, end)
			idx += 6
		}
		// 用户筛选条件
		if wechat != "" {
			whereParts = append(whereParts, `l.worker_wechat = $`+strconv.Itoa(idx))
			params = append(params, wechat)
			idx++
		}
		// 加班筛选条件
		if isOvertimeStr != "" {
			isOvertime := false
			if isOvertimeStr == "1" || strings.ToLower(isOvertimeStr) == "true" {
				isOvertime = true
			}
			whereParts = append(whereParts, `l.is_overtime = $`+strconv.Itoa(idx))
			params = append(params, isOvertime)
			idx++
		}
		// 组装最终 WHERE
		where := ""
		if len(whereParts) > 0 {
			where = "WHERE " + strings.Join(whereParts, " AND ")
		}
		// 3. 查询（列顺序与 Labor 结构体一一对应）
		sqlQuery := `SELECT l.id, l.name, l.worker_wechat, l.start_at, l.end_at,
	               l.weight, l.points, l.is_overtime, l.content, l.images, u.nickname
	        FROM labors l
	        LEFT JOIN users u ON l.worker_wechat = u.wechat_id
	        ` + where + `
	        ORDER BY l.start_at DESC`

		if limit > 0 {
			sqlQuery += ` LIMIT $` + strconv.Itoa(idx)
			params = append(params, limit)
			idx++
		}

		// query database
		var rows *sql.Rows
		var err error
		if len(params) == 0 {
			rows, err = db.Query(sqlQuery)
		} else {
			rows, err = db.Query(sqlQuery, params...)
		}
		if err != nil {
			log.Printf("err=%+v", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		// read to list for transfer data
		var list []models.Labor
		for rows.Next() {
			var l models.Labor
			if err := rows.Scan(
				&l.ID, &l.Name, &l.WorkerWechat,
				&l.StartAt, &l.EndAt,
				&l.Weight, &l.Points, &l.IsOvertime, &l.Content,
				&l.Images, &l.Nickname); err != nil {
				continue
			}
			list = append(list, l)
		}
		succ(c, gin.H{"labors": list})
	})
	// 获取被修改过的劳动记录
	r.GET("/labors/modified", func(c *gin.Context) {
		if getUser(c) == nil {
			fail(c, 401, "未登录")
			return
		}

		// 查询被修改过的劳动记录（updated_at日期与start_at日期不同的记录，排除加班补偿记录）
		query := `
			SELECT l.id, l.name, l.worker_wechat, l.start_at, l.end_at,
				   l.weight, l.points, l.is_overtime, l.content, l.images,
				   u.nickname, l.updated_at as update_time
			FROM public.labors l
			JOIN public.users u ON l.worker_wechat = u.wechat_id
			WHERE DATE_TRUNC('day', l.updated_at) != DATE_TRUNC('day', l.start_at)
			  AND l.updated_at IS NOT NULL
			  AND l.is_overtime = false
			ORDER BY l.updated_at DESC`

		rows, err := db.Query(query)
		if err != nil {
			log.Println("get modified labors err=", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		type ModifiedLabor struct {
			models.Labor
			UpdateTime string `json:"update_time"`
		}

		var labors []ModifiedLabor
		for rows.Next() {
			var l ModifiedLabor
			if err := rows.Scan(
				&l.ID, &l.Name, &l.WorkerWechat, &l.StartAt, &l.EndAt,
				&l.Weight, &l.Points, &l.IsOvertime, &l.Content, &l.Images,
				&l.Nickname, &l.UpdateTime); err != nil {
				continue
			}
			labors = append(labors, l)
		}

		succ(c, gin.H{"labors": labors})
	})

	r.POST("/labors", func(c *gin.Context) {
		if getUser(c) == nil {
			fail(c, 401, "未登录")
			return
		}
		var l models.Labor
		if err := c.ShouldBindJSON(&l); err != nil {
			fail(c, 400, "参数错误")
			return
		} else {
			log.Printf("create labor=%+v", l)
		}
		if l.WorkerWechat == "" {
			fail(c, 400, "未登录")
			return
		}
		if l.EndAt != nil && l.Name == "" {
			fail(c, 400, "缺少字段")
			return
		}
		if l.StartAt == "" {
			l.StartAt = time.Now().Format("2006-01-02 15:04:05")
		}
		start, _ := normalizeMySQLDatetime(l.StartAt)
		var end *string
		if l.EndAt != nil {
			t, _ := normalizeMySQLDatetime(*l.EndAt)
			end = &t
		}
		log.Println("start=", start, "end=", end)
		res, err := db.Exec("INSERT INTO labors(name,worker_wechat,start_at,end_at,weight,points) VALUES($1,$2,$3,$4,$5,$6)",
			l.Name, l.WorkerWechat, start, end, l.Weight, l.Points)
		if err != nil {
			log.Println("insert labor error =", err)
			fail(c, 500, "插入失败")
			return
		}
		id, _ := res.LastInsertId()
		succ(c, gin.H{"id": id})
	})
	r.PUT("/labors/:id", func(c *gin.Context) {
		if getUser(c) == nil {
			fail(c, 401, "未登录")
			return
		}

		idStr := c.Param("id")
		id, err := strconv.Atoi(idStr)
		if err != nil || id == 0 {
			fail(c, 400, "无效的 id")
			return
		}

		var in struct {
			Raw map[string]interface{} `json:"-"` // 保存原始 JSON，方便调试
		}
		if err := c.ShouldBindJSON(&in.Raw); err != nil {
			fail(c, 400, "参数错误")
			return
		} else {
			log.Printf("update labor Raw=%+v", in.Raw)
		}

		// 1. 读取真实列名（防注入 & 防拼错）
		colRows, err := db.Query(`
			SELECT COLUMN_NAME
			FROM INFORMATION_SCHEMA.COLUMNS
			WHERE TABLE_NAME = 'labors'
			AND TABLE_SCHEMA = 'public'`)
		if err != nil {
			log.Println("update_labor read column err=", err)
			fail(c, 500, "读取列信息失败")
			return
		} else {
			log.Println("update labor read colRows ok")
		}
		defer colRows.Close()
		cols := make(map[string]struct{})
		for colRows.Next() {
			var name string
			colRows.Scan(&name)
			cols[name] = struct{}{}
		}

		// 2. 白名单字段（与 PHP 相同）
		whiteList := []string{"name", "start_at", "end_at", "hours", "weight", "points", "worker_wechat", "content"}
		tz, _ := time.LoadLocation("Asia/Shanghai")

		sets := make([]string, 0, len(whiteList))
		args := make([]interface{}, 0, len(whiteList))

		setIdx := 1
		for _, k := range whiteList {
			v, ok := in.Raw[k]
			if !ok || v == nil {
				continue
			}
			if _, exists := cols[k]; !exists {
				log.Printf("update_labor ignore field %s (not in table)", k)
				continue
			}
			// 时间字段统一转本地 MySQL 格式
			if k == "start_at" || k == "end_at" {
				s, _ := v.(string)
				if s == "" && k == "end_at" {
					// 清空结束时间
					sets = append(sets, "end_at=NULL")
					continue
				}
				t, err := time.Parse(time.RFC3339, s)
				if err != nil {
					// 尝试无 TZ 格式
					t, _ = time.ParseInLocation("2006-01-02 15:04:05", s, tz)
				}
				if !t.IsZero() {
					sets = append(sets, fmt.Sprintf("%s=$%d", k, setIdx))
					args = append(args, t.Format("2006-01-02 15:04:05"))
					setIdx++
				}
				continue
			}
			// 其余字段直接占位
			sets = append(sets, fmt.Sprintf("%s=$%d", k, setIdx))
			args = append(args, v)
			setIdx++
		}

		if len(sets) == 0 {
			fail(c, 400, "无可更新字段")
			return
		}

		// 3. 可选：自动重算 hours/points（若前端同时传了 start/end/weight）
		if _, hasStart := in.Raw["start_at"]; hasStart {
			if _, hasEnd := in.Raw["end_at"]; hasEnd {
				if _, hasWeight := in.Raw["weight"]; hasWeight {
					// 从 payload 取最新值（已转 MySQL 格式）
					st, _ := time.ParseInLocation("2006-01-02 15:04:05", in.Raw["start_at"].(string), tz)
					ed, _ := time.ParseInLocation("2006-01-02 15:04:05", in.Raw["end_at"].(string), tz)
					if !st.IsZero() && !ed.IsZero() {
						hours := ed.Sub(st).Hours()
						if hours < 0 {
							hours += 24
						}
						hours = math.Round(hours*100) / 100
						weight := 1.0
						if w, ok := in.Raw["weight"].(float64); ok {
							weight = w
						}
						points := math.Round(hours*weight*100) / 100

						// 检查是否已经包含hours和points，如果没有则添加
						hasHours := false
						hasPoints := false
						for _, set := range sets {
							if strings.HasPrefix(set, "hours=") {
								hasHours = true
							}
							if strings.HasPrefix(set, "points=") {
								hasPoints = true
							}
						}

						if !hasHours {
							sets = append(sets, fmt.Sprintf(`hours=$%d`, setIdx))
							args = append(args, hours)
							setIdx++
						}
						if !hasPoints {
							sets = append(sets, fmt.Sprintf(`points=$%d`, setIdx))
							args = append(args, points)
							setIdx++
						}
					}
				}
			}
		}

		args = append(args, id) // WHERE id=$?
		sql := "UPDATE labors SET " + strings.Join(sets, ",") + " WHERE id=$" + strconv.Itoa(setIdx)
		log.Println("update_labor sql:", sql)
		log.Println("update_labor args:", args)

		if _, err := db.Exec(sql, args...); err != nil {
			log.Println("update_labor exec error:", err)
			fail(c, 500, "更新失败")
			return
		}
		succ(c, nil)
	})
	r.DELETE("/labors/:id", func(c *gin.Context) {
		if getUser(c) == nil {
			fail(c, 401, "未登录")
			return
		}

		idStr := c.Param("id")
		id, err := strconv.Atoi(idStr)
		if err != nil || id == 0 {
			fail(c, 400, "无效的 id")
			return
		}

		// 1. 查记录是否存在
		var row struct {
			ID           int64  `json:"id"`
			WorkerWechat string `json:"worker_wechat"`
		}
		err = db.QueryRow("SELECT id, worker_wechat FROM labors WHERE id = $1 LIMIT 1", id).
			Scan(&row.ID, &row.WorkerWechat)
		if err == sql.ErrNoRows {
			fail(c, 404, "记录不存在")
			return
		}
		if err != nil {
			fail(c, 500, "db_error")
			return
		}

		// 2. 权限校验
		su := getUser(c)
		isAdmin := su != nil && su.ID == 1
		isOwner := su != nil && su.WechatID == row.WorkerWechat
		if !isAdmin && !isOwner {
			fail(c, 403, "forbidden")
			return
		}

		// 3. 删除
		if _, err := db.Exec("DELETE FROM labors WHERE id = $1", id); err != nil {
			log.Println("delete_labor exec error:", err)
			fail(c, 500, "删除失败")
			return
		}
		succ(c, nil)
	})

	// 日汇总
	r.GET("/summary/daily", func(c *gin.Context) {
		day := c.Query("day")
		if day == "" {
			c.JSON(400, gin.H{"msg": "缺少 day 参数"})
			return
		}
		rows, err := db.Query(
			`SELECT worker_wechat, day, total_hours, total_points, updated_at
          FROM labor_daily_summary
          WHERE day = $1`, day)
		if err != nil {
			c.JSON(500, gin.H{"msg": "查询失败"})
			return
		}
		defer rows.Close()

		type rec struct {
			WorkerWechat string  `json:"worker_wechat"`
			Day          string  `json:"day"`
			TotalHours   float64 `json:"total_hours"`
			TotalPoints  float64 `json:"total_points"`
			UpdatedAt    string  `json:"updated_at"`
		}
		var list []rec
		for rows.Next() {
			var r rec
			if err := rows.Scan(&r.WorkerWechat, &r.Day,
				&r.TotalHours, &r.TotalPoints, &r.UpdatedAt); err != nil {
				continue
			}
			list = append(list, r)
		}
		c.JSON(200, gin.H{"rows": list})
	})

	// 周汇总
	r.GET("/summary/weekly", func(c *gin.Context) {
		monday := c.Query("monday")
		if monday == "" {
			c.JSON(400, gin.H{"msg": "缺少 monday 参数"})
			return
		}
		rows, err := db.Query(
			`SELECT worker_wechat, monday, total_hours, total_points, updated_at
          FROM labor_weekly_summary
          WHERE monday = $1`, monday)
		if err != nil {
			c.JSON(500, gin.H{"msg": "查询失败"})
			return
		}
		defer rows.Close()

		type rec struct {
			WorkerWechat string  `json:"worker_wechat"`
			Monday       string  `json:"monday"`
			TotalHours   float64 `json:"total_hours"`
			TotalPoints  float64 `json:"total_points"`
			UpdatedAt    string  `json:"updated_at"`
		}
		var list []rec
		for rows.Next() {
			var r rec
			if err := rows.Scan(&r.WorkerWechat, &r.Monday,
				&r.TotalHours, &r.TotalPoints, &r.UpdatedAt); err != nil {
				continue
			}
			list = append(list, r)
		}
		c.JSON(200, gin.H{"rows": list})
	})

	// evaluations
	r.GET("/evaluations", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}
		laborIDStr := c.Query("labor_id")
		var rows *sql.Rows
		var err error
		if laborIDStr != "" {
			laborID, _ := strconv.ParseInt(laborIDStr, 10, 64)
			rows, err = db.Query(`
			SELECT e.id, e.labor_id, e.evaluator_id, e.eval_coeff, e.reason, e.evidence,
			       e.images, e.created_at, e.updated_at,
				   u.nickname AS evaluator_name,
			       l.name AS labor_name,
			       ul.nickname AS member_nickname,
			       l.points AS original_points
			FROM evaluations e
			LEFT JOIN users u ON e.evaluator_id = u.id
			LEFT JOIN labors l ON e.labor_id = l.id
			LEFT JOIN users ul ON l.worker_wechat = ul.wechat_id
			WHERE e.labor_id = $1
			ORDER BY e.id DESC`, laborID)
		} else {
			rows, err = db.Query(`
			SELECT e.id, e.labor_id, e.evaluator_id, e.eval_coeff, e.reason, e.evidence,
			e.images, e.created_at, e.updated_at
			FROM evaluations e
			ORDER BY e.id DESC`)
		}
		if err != nil {
			log.Println("get evaluations err=", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		var list []models.Evaluation
		for rows.Next() {
			var ev models.Evaluation
			_ = rows.Scan(&ev.ID, &ev.LaborID, &ev.EvaluatorID, &ev.EvalCoeff, &ev.Reason, &ev.Evidence, &ev.Images, &ev.CreatedAt, &ev.UpdatedAt)
			list = append(list, ev)
		}
		/*
			// 补充图片
			if len(list) > 0 {
				ids := make([]int64, len(list))
				for i, v := range list {
					ids[i] = v.ID
				}
				imgRows, _ := db.Query(`SELECT evaluation_id, image_path FROM evaluation_images WHERE evaluation_id = ANY($1)`, pq.Array(ids))
				defer imgRows.Close()
				imgMap := make(map[int64][]EvaluationImage)
				for imgRows.Next() {
					var im EvaluationImage
					_ = imgRows.Scan(&im.EvaluationID, &im.ImagePath)
					imgMap[im.EvaluationID] = append(imgMap[im.EvaluationID], im)
				}
				for i := range list {
					list[i].Images = imgMap[list[i].ID]
				}
			}
		*/
		succ(c, gin.H{"evaluations": list})
	})
	r.POST("/evaluations", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}
		type Req struct {
			LaborID   int64   `json:"labor_id" binding:"required"`
			EvalCoeff float64 `json:"eval_coeff" binding:"required"`
			Reason    string  `json:"reason" binding:"required"`
			Evidence  string  `json:"evidence" binding:"required"`
		}
		var req Req
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, 400, "参数错误")
			return
		}
		if req.EvalCoeff < 0.1 || req.EvalCoeff > 2 {
			fail(c, 400, "eval_coeff 必须在 0.1~2 之间")
			return
		}
		// 存在则更新，否则插入
		var id int64
		err := db.QueryRow(`SELECT id FROM evaluations WHERE labor_id=$1 AND evaluator_id=$2`, req.LaborID, u.ID).Scan(&id)
		if err == nil {
			_, _ = db.Exec(`UPDATE evaluations SET eval_coeff=$1, reason=$2, evidence=$3 WHERE id=$4`,
				req.EvalCoeff, req.Reason, req.Evidence, id)
		} else {
			_ = db.QueryRow(`INSERT INTO evaluations(labor_id, evaluator_id, eval_coeff, reason, evidence)
			VALUES($1,$2,$3,$4,$5) RETURNING id`,
				req.LaborID, u.ID, req.EvalCoeff, req.Reason, req.Evidence).Scan(&id)
		}
		succ(c, gin.H{"id": id})
	})
	r.POST("/delete_evaluation", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		var in struct {
			ID int `json:"id"`
		}
		if err := c.ShouldBindJSON(&in); err != nil || in.ID == 0 {
			fail(c, 400, "缺少 id")
			return
		}

		// 校验所有权
		var evaluatorID int
		err := db.QueryRow(`SELECT evaluator_id FROM evaluations WHERE id=$1`, in.ID).Scan(&evaluatorID)
		if err == sql.ErrNoRows {
			fail(c, 404, "评价不存在")
			return
		}
		if evaluatorID != u.ID {
			fail(c, 403, "无权删除")
			return
		}
		// 先删图片文件 & 记录
		rows, _ := db.Query(`SELECT image_path FROM evaluation_images WHERE evaluation_id=$1`, in.ID)
		defer rows.Close()
		for rows.Next() {
			var p string
			_ = rows.Scan(&p)
			_ = safeDeleteFile(p)
		}
		_, _ = db.Exec(`DELETE FROM evaluation_images WHERE evaluation_id=$1`, in.ID)
		_, _ = db.Exec(`DELETE FROM evaluations WHERE id=$1`, in.ID)
		succ(c, nil)
	})
	r.DELETE("/evaluations/:id", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}
		idStr := c.Param("id")
		id, _ := strconv.ParseInt(idStr, 10, 64)
		if id == 0 {
			fail(c, 400, "缺少 id")
			return
		}
		// 校验所有权
		var evaluatorID int
		err := db.QueryRow(`SELECT evaluator_id FROM evaluations WHERE id=$1`, id).Scan(&evaluatorID)
		if err == sql.ErrNoRows {
			fail(c, 404, "评价不存在")
			return
		}
		if evaluatorID != u.ID {
			fail(c, 403, "无权删除")
			return
		}
		// 先删图片文件 & 记录
		rows, _ := db.Query(`SELECT image_path FROM evaluation_images WHERE evaluation_id=$1`, id)
		defer rows.Close()
		for rows.Next() {
			var p string
			_ = rows.Scan(&p)
			_ = safeDeleteFile(p)
		}
		_, _ = db.Exec(`DELETE FROM evaluation_images WHERE evaluation_id=$1`, id)
		_, _ = db.Exec(`DELETE FROM evaluations WHERE id=$1`, id)
		succ(c, nil)
	})

	// leaves
	r.GET("/leaves", func(c *gin.Context) {
		if getUser(c) == nil {
			fail(c, 401, "未登录")
			return
		}

		// 获取所有休假记录
		query := `
			SELECT lr.id, lr.user_id, lr.leave_date, lr.status, lr.created_at,
				   u.nickname, u.wechat_id
			FROM leave_records lr
			LEFT JOIN users u ON lr.user_id = u.id
			ORDER BY lr.leave_date DESC, lr.created_at DESC`

		rows, err := db.Query(query)
		if err != nil {
			log.Println("get leaves err=", err)
			fail(c, 500, "查询失败")
			return
		}
		defer rows.Close()

		type LeaveRecord struct {
			ID        int64  `json:"id"`
			UserID    int    `json:"user_id"`
			Nickname  string `json:"nickname"`
			WechatID  string `json:"wechat_id"`
			LeaveDate string `json:"leave_date"`
			Status    string `json:"status"`
			CreatedAt string `json:"created_at"`
		}

		var leaveRecords []LeaveRecord
		for rows.Next() {
			var lr LeaveRecord
			// 注意：Scan 的顺序必须与 SELECT 的列顺序完全匹配
			// SELECT: lr.id, lr.user_id, lr.leave_date, lr.status, lr.created_at, u.nickname, u.wechat_id
			if err := rows.Scan(&lr.ID, &lr.UserID, &lr.LeaveDate, &lr.Status, &lr.CreatedAt, &lr.Nickname, &lr.WechatID); err != nil {
				log.Println("Scan error:", err)
				continue
			}
			leaveRecords = append(leaveRecords, lr)
		}

		succ(c, gin.H{"leaves": leaveRecords})
	})
	r.POST("/leaves", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		var in struct {
			LeaveDate string `json:"leave_date" binding:"required"`
			Status    string `json:"status"`
		}
		if err := c.ShouldBindJSON(&in); err != nil {
			fail(c, 400, "参数错误")
			return
		}

		// 验证日期格式
		if _, err := time.Parse("2006-01-02", in.LeaveDate); err != nil {
			fail(c, 400, "无效的日期格式，应为 YYYY-MM-DD")
			return
		}

		// 验证状态
		if in.Status == "" {
			in.Status = "休假空闲"
		}
		if in.Status != "休假空闲" && in.Status != "休假加班" {
			fail(c, 400, "无效的状态值")
			return
		}

		// 如果已存在该日期的休假记录，更新现有的记录而不是创建新的
		var existingID int64
		err := db.QueryRow("SELECT id FROM leave_records WHERE user_id = $1 AND leave_date = $2",
			u.ID, in.LeaveDate).Scan(&existingID)
		if err == nil {
			// 更新现有的记录
			_, err = db.Exec("UPDATE leave_records SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
				in.Status, existingID)
			if err != nil {
				log.Println("update leave record error =", err)
				fail(c, 500, "更新失败")
				return
			}
			succ(c, gin.H{"id": existingID, "message": "休假申请更新成功"})
			return
		}

		// 插入新记录
		res, err := db.Exec("INSERT INTO leave_records(user_id, leave_date, status) VALUES($1, $2, $3)",
			u.ID, in.LeaveDate, in.Status)
		if err != nil {
			log.Println("insert leave record error =", err)
			fail(c, 500, "插入失败")
			return
		}

		id, _ := res.LastInsertId()
		succ(c, gin.H{"id": id, "message": "休假申请成功"})
	})
	r.DELETE("/leaves/:id", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}

		idStr := c.Param("id")
		id, err := strconv.ParseInt(idStr, 10, 64)
		if err != nil || id == 0 {
			fail(c, 400, "无效的 id")
			return
		}

		// 1. 查记录是否存在并校验所有权
		var userID int
		err = db.QueryRow("SELECT user_id FROM leave_records WHERE id = $1", id).Scan(&userID)
		if err == sql.ErrNoRows {
			fail(c, 404, "休假记录不存在")
			return
		}
		if err != nil {
			log.Println("delete leave record error =", err)
			fail(c, 500, "查询失败")
			return
		}

		// 权限校验：只能删除自己的休假记录
		if userID != u.ID {
			fail(c, 403, "只能删除自己的休假记录")
			return
		}

		// 2. 删除记录
		if _, err := db.Exec("DELETE FROM leave_records WHERE id = $1", id); err != nil {
			log.Println("delete leave record error =", err)
			fail(c, 500, "删除失败")
			return
		}
		succ(c, gin.H{"message": "休假记录删除成功"})
	})
}
