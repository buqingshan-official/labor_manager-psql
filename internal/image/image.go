package image

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"go-task/internal/models"
	"io"
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

func init() { fmt.Println("image.go loaded") }

var allowExts = map[string]bool{
	".jpg":  true,
	".jpeg": true,
	".png":  true,
	".webp": true,
}

// 解析service_object为table和id
func parseServiceObject(so string) (table string, id string, ok bool) {
	parts := strings.SplitN(so, "_", 2)
	if len(parts) != 2 {
		return "", "", false
	}
	if parts[0] == "labor" || parts[0] == "evaluation" {
		return parts[0] + "s", parts[1], true
	}
	return "", "", false
}

// 更新数据库中的images列，添加新文件名
func addImageToDB(db *sql.DB, table, id, filename string) error {
	var imagesStr sql.NullString
	err := db.QueryRow(fmt.Sprintf("SELECT images FROM %s WHERE id = $1", table), id).Scan(&imagesStr)
	if err != nil {
		return err
	}
	var filenames []string
	if imagesStr.Valid && imagesStr.String != "" {
		json.Unmarshal([]byte(imagesStr.String), &filenames)
	}
	// 检查是否已存在
	for _, fn := range filenames {
		if fn == filename {
			return nil // 已存在
		}
	}
	filenames = append(filenames, filename)
	data, _ := json.Marshal(filenames)
	_, err = db.Exec(fmt.Sprintf("UPDATE %s SET images = $1 WHERE id = $2", table), string(data), id)
	return err
}

// 从数据库中移除文件名
func removeImageFromDB(db *sql.DB, table, id, filename string) error {
	var imagesStr sql.NullString
	err := db.QueryRow(fmt.Sprintf("SELECT images FROM %s WHERE id = $1", table), id).Scan(&imagesStr)
	if err != nil {
		return err
	}
	var filenames []string
	if imagesStr.Valid && imagesStr.String != "" {
		json.Unmarshal([]byte(imagesStr.String), &filenames)
	}
	// 移除
	newList := make([]string, 0, len(filenames))
	for _, fn := range filenames {
		if fn != filename {
			newList = append(newList, fn)
		}
	}
	var data []byte
	if len(newList) > 0 {
		data, _ = json.Marshal(newList)
	} else {
		data = []byte("[]")
	}
	_, err = db.Exec(fmt.Sprintf("UPDATE %s SET images = $1 WHERE id = $2", table), string(data), id)
	return err
}

// 根据规范生成新文件名
// serviceObject: labor_5 | evaluation_3
func generateImageName(serviceObject string) (string, error) {
	// 序号 = 当前已存文件数+1
	dir := filepath.Join("static", "images")
	_ = os.MkdirAll(dir, 0755)
	matches, _ := filepath.Glob(filepath.Join(dir, serviceObject+"_*_*.jpg"))
	next := len(matches) + 1
	ts := time.Now().Format("2006-01-02_150405")
	return fmt.Sprintf("%s_%d_%s.jpg", serviceObject, next, ts), nil
}

// 统一保存文件
func saveUploadedFile(file *multipart.FileHeader, dst string) error {
	src, err := file.Open()
	if err != nil {
		return err
	}
	defer src.Close()
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer out.Close()
	_, err = io.Copy(out, src)
	return err
}

// ---------- 路由 ----------
func RegisterImageRoutes(r *gin.RouterGroup, db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) {
	// 1. 上传
	r.POST("/upload_image", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}
		file, err := c.FormFile("file")
		if err != nil {
			fail(c, 400, "缺少 file 字段")
			return
		}
		// 允许白名单的图片后缀
		ext := strings.ToLower(filepath.Ext(file.Filename))
		if !allowExts[ext] {
			fail(c, 400, "只支持 jpg、jpeg、png、webp")
			return
		}
		serviceObject := c.PostForm("service_object")
		if serviceObject == "" ||
			(!strings.HasPrefix(serviceObject, "labor_") &&
				!strings.HasPrefix(serviceObject, "evaluation_")) {
			fail(c, 400, "service_object 格式错误")
			return
		}
		name, _ := generateImageName(serviceObject)
		dst := filepath.Join("static", "images", name)
		if err := saveUploadedFile(file, dst); err != nil {
			fail(c, 500, "保存失败")
			return
		}
		// 更新数据库
		table, id, ok := parseServiceObject(serviceObject)
		if !ok {
			fail(c, 400, "service_object 格式错误")
			return
		}
		if err := addImageToDB(db, table, id, name); err != nil {
			fail(c, 500, "数据库更新失败")
			return
		}
		succ(c, gin.H{"image_url": "/static/images/" + name})
	})

	// 2. 获取（gin 的 Static 已托管，无需额外代码）
	// 2. 查询某条劳动的全部图片
	r.GET("/get_labor_images", func(c *gin.Context) {
		lid := c.Query("labor_id")
		if lid == "" {
			fail(c, 400, "缺少 labor_id")
			return
		}
		var imagesStr sql.NullString
		err := db.QueryRow("SELECT images FROM labors WHERE id = $1", lid).Scan(&imagesStr)
		if err != nil {
			fail(c, 500, "查询失败")
			return
		}
		var urls []string
		if imagesStr.Valid && imagesStr.String != "" {
			var filenames []string
			if err := json.Unmarshal([]byte(imagesStr.String), &filenames); err == nil {
				for _, fn := range filenames {
					urls = append(urls, "/static/images/"+fn)
				}
			}
		}
		succ(c, gin.H{"images": urls})
	})

	// 3. 查询某条评价的全部图片
	r.GET("/get_evaluation_images", func(c *gin.Context) {
		eid := c.Query("evaluation_id")
		if eid == "" {
			fail(c, 400, "缺少 evaluation_id")
			return
		}
		var imagesStr sql.NullString
		err := db.QueryRow("SELECT images FROM evaluations WHERE id = $1", eid).Scan(&imagesStr)
		if err != nil {
			fail(c, 500, "查询失败")
			return
		}
		var urls []string
		if imagesStr.Valid && imagesStr.String != "" {
			var filenames []string
			if err := json.Unmarshal([]byte(imagesStr.String), &filenames); err == nil {
				for _, fn := range filenames {
					urls = append(urls, "/static/images/"+fn)
				}
			}
		}
		succ(c, gin.H{"images": urls})
	})

	// 3. 删除
	r.DELETE("/delete_image", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}
		imageName := c.Query("image_name")
		if imageName == "" {
			fail(c, 400, "缺少 image_name")
			return
		}
		// 防止穿越
		if strings.Contains(imageName, "..") || filepath.IsAbs(imageName) {
			fail(c, 400, "非法路径")
			return
		}
		path := filepath.Join("static", "images", imageName)
		if _, err := os.Stat(path); os.IsNotExist(err) {
			fail(c, 404, "文件不存在")
			return
		}
		_ = os.Remove(path)
		// 从数据库移除
		// 解析imageName，如labor_5_1_... -> table labors, id 5
		parts := strings.SplitN(imageName, "_", 3)
		if len(parts) >= 2 {
			table := parts[0] + "s" // labor -> labors
			id := parts[1]
			if table == "labors" || table == "evaluations" {
				_ = removeImageFromDB(db, table, id, imageName) // 忽略错误
			}
		}
		succ(c, nil)
	})

	// 兼容前端：POST /api/images (替代 /api/upload_image)
	r.POST("/images", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}
		file, err := c.FormFile("file")
		if err != nil {
			fail(c, 400, "缺少 file 字段")
			return
		}
		// 允许白名单的图片后缀
		ext := strings.ToLower(filepath.Ext(file.Filename))
		if !allowExts[ext] {
			fail(c, 400, "只支持 jpg、jpeg、png、webp")
			return
		}
		serviceObject := c.PostForm("service_object")
		if serviceObject == "" ||
			(!strings.HasPrefix(serviceObject, "labor_") &&
				!strings.HasPrefix(serviceObject, "evaluation_")) {
			fail(c, 400, "service_object 格式错误")
			return
		}
		name, _ := generateImageName(serviceObject)
		dst := filepath.Join("static", "images", name)
		if err := saveUploadedFile(file, dst); err != nil {
			fail(c, 500, "保存失败")
			return
		}
		// 更新数据库
		table, id, ok := parseServiceObject(serviceObject)
		if !ok {
			fail(c, 400, "service_object 格式错误")
			return
		}
		if err := addImageToDB(db, table, id, name); err != nil {
			fail(c, 500, "数据库更新失败")
			return
		}
		succ(c, gin.H{"image_url": "/static/images/" + name})
	})

	// 兼容前端：DELETE /api/images (替代 /api/delete_image)
	r.DELETE("/images", func(c *gin.Context) {
		u := getUser(c)
		if u == nil {
			fail(c, 401, "未登录")
			return
		}
		imageName := c.Query("image_name")
		if imageName == "" {
			fail(c, 400, "缺少 image_name")
			return
		}
		// 防止穿越
		if strings.Contains(imageName, "..") || filepath.IsAbs(imageName) {
			fail(c, 400, "非法路径")
			return
		}
		path := filepath.Join("static", "images", imageName)
		if _, err := os.Stat(path); os.IsNotExist(err) {
			fail(c, 404, "文件不存在")
			return
		}
		_ = os.Remove(path)
		// 从数据库移除
		// 解析imageName，如labor_5_1_... -> table labors, id 5
		parts := strings.SplitN(imageName, "_", 3)
		if len(parts) >= 2 {
			table := parts[0] + "s" // labor -> labors
			id := parts[1]
			if table == "labors" || table == "evaluations" {
				_ = removeImageFromDB(db, table, id, imageName) // 忽略错误
			}
		}
		succ(c, nil)
	})
}
