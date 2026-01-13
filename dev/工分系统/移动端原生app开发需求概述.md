# 文件说明-移动端原生app开发需求概述
 * 主要功能
 * 主要数据
 * 访问接口 

## 主要功能
功能：用户认证、劳动计时、劳动统计、劳动评价

模块：表格UI

### 用户认证
登录、注册
注册：不能随意注册，目前注册需要和后端核对白名单

### 劳动计时

* 界面设计：
  * 居中的用户信息显示（昵称）和大圆形计时按钮
  * 包含本用户所有劳动记录的表格（支持本用户编辑）
* 计时操作：
  * 点击开始/结束按钮切换状态
  * 结束时填写劳动名称和劳动内容，并可上传相关图片
* 可编辑项：
  * 全部可编辑，但有范围限制
  * 支持设置劳动权重（0-3范围）
  
#### 劳动记录表格

显示详细的劳动记录：

* 列：操作-查看、开始时间、结束时间、成员昵称、劳动名称、劳动内容、工时、权重、工分

### 劳动实况

#### 成员状态表格
显示所有成员的实时状态：

* 列：操作-查看、成员昵称、当前状态（忙碌/休息）、今日工时、本周工时

#### 劳动记录表格
显示详细的劳动记录：

* 列：操作-查看、开始时间、结束时间、成员昵称、劳动名称、劳动内容、工时、权重、工分


### 评价系统

#### 基本统计

基本统计
总劳动记录数：
88
总原工时：
192.37
总新工时：
192.37
平均评价系数：
1.00

#### 评价比例

已评价和未评价的劳动项占比

#### 工时排名

格式：
    {{名次}} {{昵称}} {{总工时}}
    ...

#### 劳动评价表格

* 列：
  * 开始时间 	
  * 结束时间 	
  * 成员昵称 	
  * 劳动名称 	
  * 劳动内容 	
  * 原工时 	
  * 原权重 	
  * 原工分 	
  * 评价系数 	
  * 新工分 	
  * 进行评价按钮
  * 查看评价按钮

#### 子页面
##### “查看全部评价记录” 子页面
###### 劳动评价表格

* 列：
  * 操作-查看
  * 评价人
  * 成员昵称
  * 劳动名称
  * 评价系数
  * 原工分
  * 新工分
  * 创建时间

##### “全部成员评分对比” 子页面

###### 成员评分对比图
以各成员为横轴，
包括柱状图为“总原工分”和“总新工分”
包括折线图为“平均评价系数”

###### 成员评分对比表

* 列
  * 排名
  * 成员昵称
  * 评价系数
  * 平均评价系数
  * 总原工分总计
  * 新工分总计
  * 工分变化

### 表格UI
1. 日期筛选
2. 搜索过滤
3. 分页显示
4. 导出Excel
5. 上传和加载图片
6. 点击列标题排序








## 主要数据

使用PostgreSQL数据库，数据库名为 `task_manager`。

主要数据表：

### users表（用户信息）
* id: SERIAL PRIMARY KEY
* nickname: VARCHAR(64) - 用户昵称
* wechat_id: VARCHAR(128) UNIQUE - 微信号
* password: VARCHAR(128) - 密码哈希
* created_at, updated_at: TIMESTAMPTZ

type User struct {
	ID       int    `json:"id"`
	Nickname string `json:"nickname"`
	WechatID string `json:"wechat"`
	Password string `json:"password"`
}

### labors表（劳动记录）
* id: BIGSERIAL PRIMARY KEY
* name: VARCHAR(255) - 劳动名称
* worker_wechat: VARCHAR(128) - 劳动者微信号
* start_at: TIMESTAMPTZ - 开始时间
* end_at: TIMESTAMPTZ - 结束时间
* weight: FLOAT DEFAULT 1 - 劳动权重
* points: FLOAT DEFAULT 0 - 工分
* content: TEXT - 劳动内容描述
* images: TEXT - 图片文件名列表
* created_at, updated_at: TIMESTAMPTZ

type Labor struct {
	ID           int64   `json:"id"`
	Name         string  `json:"name"`
	WorkerWechat string  `json:"worker_wechat"`
	StartAt      string  `json:"start_at"`
	EndAt        *string `json:"end_at,omitempty"`
	Weight       float64 `json:"weight"`
	Points       float64 `json:"points"`
	Content      *string `json:"content,omitempty"`
	Images       *string `json:"images,omitempty"`   // 图片文件名列表
	Nickname     *string `json:"nickname,omitempty"` // 联表 users
}

### evaluations表（评价记录）
* id: BIGSERIAL PRIMARY KEY
* labor_id: BIGINT - 关联劳动记录
* evaluator_id: INT - 评价者ID
* eval_coeff: FLOAT - 评价系数
* reason: TEXT - 评价理由
* evidence: TEXT - 证据
* images: TEXT - 图片文件名列表
* created_at, updated_at: TIMESTAMPTZ

type Evaluation struct {
	ID          int64     `json:"id"`
	LaborID     int64     `json:"labor_id"`
	EvaluatorID int       `json:"evaluator_id"`
	EvalCoeff   float64   `json:"eval_coeff"`
	Reason      string    `json:"reason"`
	Evidence    string    `json:"evidence"`
	Images      *string   `json:"images,omitempty"` // 图片文件名列表
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
	/*
		// 联表冗余字段，仅查询时用
		EvaluatorName  string            `json:"evaluator_name,omitempty"`
		LaborName      string            `json:"labor_name,omitempty"`
		MemberNickname string            `json:"member_nickname,omitempty"`
		OriginalPoints float64           `json:"original_points,omitempty"`
		Images         []EvaluationImage `json:"images,omitempty"`
	*/
}