# 劳动计时管理系统

这是一个综合性的劳动计时和民主决策管理系统，基于Go + Gin + PostgreSQL构建，支持移动端操作。

## 项目概述

系统主要包含以下核心模块：

1. **劳动计时系统** - 记录和管理成员的劳动时间、工分计算
2. **议题管理系统** - 民主决策平台，支持议题提出、意见收集、投票表决
3. **评价系统** - 劳动记录的评价和审核功能
4. **人事管理系统** - 成员人事信息管理
5. **图片管理系统** - 支持劳动记录和评价的图片上传

## 技术栈

* **后端**: Go 1.24+，Gin框架，REST API
* **数据库**: PostgreSQL
* **前端**: 纯HTML/CSS/JavaScript，响应式设计适配移动端
* **部署**: Docker + systemd服务
* **备份**: 自动数据库备份脚本

## 主要功能

### 劳动计时系统
- 实时劳动计时（开始/结束）
- 自动加班计算（每日7小时阈值）
- 权重设置（0-3倍）
- 工分自动计算（工时 × 权重）
- 图片上传支持

### 议题管理系统
- 议题创建和编辑
- 多级意见系统（支持回复）
- 投票表决功能
- 议题标记（值得讨论/可以投票）
- 已读状态跟踪
- 收藏功能

### 评价系统
- 劳动记录评价
- 评价系数设置
- 图片证据上传
- 评价历史记录

### 人事管理系统
- 成员信息管理
- 成员比较统计
- 人事档案维护

### 系统功能
- 用户认证和权限管理
- 数据导出（Excel）
- 自动备份
- 响应式移动端界面

## 代码优化

* 为了提高代码可维护性和复用性，对 /static 下的 JS 和 HTML 代码进行了优化：
  * 创建了 `apiUtil.js` 模块，集中管理所有共享的 API 调用函数，如 `getSession`, `loadLabors`, `fetchLaborById` 等
  * 所有 HTML 页面都引入了 `apiUtil.js` 以使用共享的 API 函数
  * 移除了各个 JS 文件中的重复 API 函数定义
  * 保持页面特定的 API 函数（如 `createLabor` 在 `timerPage.js` 中）在各自页面中定义


## API接口

系统提供RESTful API接口，主要模块如下：

### 用户管理 API
- `GET /api/users/session` - 获取当前会话
- `POST /api/users/login` - 用户登录
- `POST /api/users/register` - 用户注册
- `GET /api/users/profile` - 获取用户资料
- `PUT /api/users/profile` - 更新用户资料

### 劳动计时 API
- `GET /api/labors` - 获取劳动记录列表
- `POST /api/labors` - 创建劳动记录
- `PUT /api/labors/:id` - 更新劳动记录
- `DELETE /api/labors/:id` - 删除劳动记录
- `POST /api/labors/:id/start` - 开始计时
- `POST /api/labors/:id/end` - 结束计时
- `GET /api/labors/stats` - 获取统计数据

### 议题管理 API
- `GET /api/issues` - 获取议题列表
- `POST /api/issues` - 创建议题
- `GET /api/issues/:id` - 获取议题详情
- `PUT /api/issues/:id` - 更新议题
- `DELETE /api/issues/:id` - 删除议题
- `POST /api/issues/:id/read` - 标记已读
- `POST /api/issues/:id/favorite` - 收藏/取消收藏
- `POST /api/issues/:id/marks` - 设置标记
- `GET /api/issues/:id/marks` - 获取标记
- `GET /api/issues/:id/marks/stats` - 获取标记统计
- `GET /api/issues/:id/read-users` - 获取已读用户列表
- `POST /api/issues/:id/manual-read` - 手动添加已读用户
- `POST /api/issues/:id/manual-opinion` - 手动添加意见确定用户

### 意见管理 API
- `GET /api/opinions` - 获取意见列表
- `POST /api/opinions` - 创建意见
- `PUT /api/opinions/:id` - 更新意见
- `DELETE /api/opinions/:id` - 删除意见

### 投票管理 API
- `GET /api/votes/:issueId` - 获取投票列表
- `POST /api/votes/:issueId` - 提交投票
- `PUT /api/votes/:issueId` - 更新投票

### 评价系统 API
- `GET /api/evaluations` - 获取评价记录
- `POST /api/evaluations` - 创建评价
- `PUT /api/evaluations/:id` - 更新评价

### 图片管理 API
- `POST /api/images/upload` - 上传图片
- `GET /api/images/:id` - 获取图片
- `DELETE /api/images/:id` - 删除图片

### 数据备份
**手动备份脚本：** 
`script/backup_manual.sh`
 - 使用pg_dump导出数据库到SQL文件。
**自动备份脚本：** 
`script/backup_auto.sh`
 - 设置每日凌晨2点自动调用数据库备份函数。
自动备份通过cron每日运行。
**数据库备份函数：** 
`sql/backup/backup_function.sql`
 - `backup_data()` 函数，
使用dblink将数据复制到 `task_manager_back` 数据库。
管理员可以通过在psql中执行 `SELECT backup_data();` 来手动备份。


## 劳动计时页面

* 界面设计：居中的用户信息显示和大圆形计时按钮
* 计时操作：点击开始/结束按钮切换状态
* 自动加班：每日累计工时超过7小时时，自动生成加班补偿（权重0.5）
* 权重设置：支持设置劳动权重（0-3范围）
* 图片功能：支持上传、查看和删除劳动相关的图片
* 任务记录：结束时填写劳动名称和描述

## 劳动实况页面

### 成员状态表格
显示所有成员的实时状态：

* 列：用户昵称、当前状态（忙碌/休息）、今日工时、本周工时
* 功能：点击列标题排序

### 劳动记录表格
显示详细的劳动记录：

* 列：日期、劳动时间段、工时、劳动名称、劳动者、劳动权重、工分
* 功能：点击列标题排序、搜索过滤、分页显示
* 导出：支持导出Excel文件（今日/本周数据）

## 评价系统页面

用于对劳动记录进行评价和审核：

* 筛选功能：按时间段、用户筛选劳动记录
* 评价操作：为每条劳动记录添加评价系数和理由
* 图片证据：支持上传图片作为评价证据
* 评价记录查看：查看历史评价记录详情

## 成员比较页面

比较不同成员的劳动统计数据：

* 个人统计：显示各成员的工时和工分汇总
* 时间筛选：支持按周、月等时间段筛选
* 数据可视化：以表格形式展示比较结果

## 安装和运行

### 环境要求
* Go 1.24+
* PostgreSQL
* 现代浏览器（支持ES6）

### 部署步骤

1. **安装依赖**
   ```bash
   go mod tidy
   ```

2. **配置数据库**
   - 确保PostgreSQL运行在localhost:5432
   - 创建数据库用户（示例：your_db_user_name）

3. **首次运行**
   - 编译 `go build -o myapp .`
   - 运行 `./myapp` 或 `go run .`
   - 访问 `http://localhost:8888`
   - 首次访问会显示初始化页面，配置数据库连接信息

4. **配置允许用户**
   - 编辑 `config.json` 中的 `allowed_users` 数组
   - 添加允许注册的微信号

5. **启动服务**
   ```bash
   ./myapp
   ```
   服务将在8081端口启动

### 开发模式
```bash
go run .
```

## 项目文件结构

```
labor_manager-psql/
├── main.go                    # Go主程序入口
├── go.mod & go.sum           # Go模块依赖
├── config.json               # 系统配置文件
├── Dockerfile & docker-compose.yml  # Docker部署配置
├── Makefile                  # 构建脚本
├── README.md                 # 项目说明文档
├── LICENSE                   # 许可证文件
│
├── internal/                 # Go后端代码
│   ├── models/              # 数据库模型和连接
│   │   ├── database.go      # 数据库连接
│   │   └── models.go        # 数据模型定义
│   ├── users/               # 用户管理模块
│   │   └── users.go
│   ├── labors/              # 劳动计时模块
│   │   └── labors.go
│   ├── issues/              # 议题管理系统
│   │   ├── issues.go        # 议题CRUD
│   │   ├── opinions.go      # 意见管理
│   │   └── vote.go          # 投票管理
│   └── image/               # 图片管理模块
│       └── image.go
│
├── sql/                     # 数据库脚本
│   ├── readme.md            # SQL部署说明
│   ├── disable_triggers.sql # 触发器管理
│   ├── labor_alter_table.sql # 劳动表修改
│   ├── voting_structure_migration.sql # 投票结构迁移
│   ├── backup/              # 备份相关脚本
│   │   ├── backup_function.sql
│   │   ├── backup_test.sql
│   │   └── readme.md
│   ├── evaluation/          # 评价系统表结构
│   │   ├── evaluation_alter_table.sql
│   │   ├── evaluation_create_table.sql
│   │   └── ...
│   ├── hr/                  # 人事管理系统表结构
│   ├── image/               # 图片表结构
│   ├── issues/              # 议题系统表结构
│   │   ├── issues_create_table.sql
│   │   ├── opinions_create_table.sql
│   │   ├── votes_create_tables.sql
│   │   ├── marks_create_table.sql
│   │   ├── decisions_create_table.sql
│   │   └── deploy_issues_changes.sql
│   ├── overtime/            # 加班计算表结构
│   └── summary/             # 汇总表结构
│
├── static/                  # 前端静态资源
│   ├── index.html           # 首页
│   ├── auth.html            # 登录页面
│   ├── timer.html           # 劳动计时页面
│   ├── live.html            # 劳动实况页面
│   ├── issues.html          # 议题列表页面
│   ├── issue-detail.html    # 议题详情页面
│   ├── issue-edit.html      # 议题编辑页面
│   ├── evaluation.html      # 评价页面
│   ├── eval-records.html    # 评价记录页面
│   ├── member-hr.html       # 人事管理页面
│   ├── member-compare.html  # 成员比较页面
│   ├── applicate.html       # 申请页面
│   ├── config.json          # 前端配置
│   ├── version.json         # 版本信息
│   ├── css/                 # 样式文件
│   │   ├── style.css        # 主样式
│   │   └── issue-marks.css  # 议题标记样式
│   ├── js/                  # JavaScript文件
│   │   ├── main.js          # 主入口
│   │   ├── apiUtil.js       # API工具函数
│   │   ├── uiUtil.js        # UI工具函数
│   │   ├── timeUtil.js      # 时间处理工具
│   │   ├── cacheUtil.js     # 缓存工具
│   │   ├── imageUtil.js     # 图片处理工具
│   │   ├── version-check.js # 版本检查
│   │   ├── authPage.js      # 登录页面逻辑
│   │   ├── timerPage.js     # 计时页面逻辑
│   │   ├── livePage.js      # 实况页面逻辑
│   │   ├── issuesPage.js    # 议题列表逻辑
│   │   ├── issueDetailPage.js # 议题详情逻辑
│   │   ├── issueEditPage.js # 议题编辑逻辑
│   │   ├── issueMarkButtons.js # 议题标记逻辑
│   │   ├── opinionUtil.js   # 意见工具
│   │   ├── voteUtil.js      # 投票工具
│   │   ├── evalutionPage.js # 评价页面逻辑
│   │   ├── eval-recordsPage.js # 评价记录逻辑
│   │   ├── member-hrPage.js # 人事管理逻辑
│   │   ├── member-comparePage.js # 成员比较逻辑
│   │   └── applicatePage.js # 申请页面逻辑
│   └── images/              # 上传的图片文件
│
├── dev/                     # 开发文档
│   ├── 议题系统/           # 议题系统开发文档
│   ├── 工分系统/           # 工分系统文档
│   ├── 人事系统/           # 人事系统文档
│   ├── 业务逻辑/           # 业务逻辑说明
│   ├── 开发协作/           # 开发协作文档
│   └── 权限封闭/           # 权限管理文档
│
├── script/                  # 部署和维护脚本
│   ├── backup_auto.sh      # 自动备份脚本
│   ├── backup_manual.sh    # 手动备份脚本
│   ├── migrate.load        # 数据迁移脚本
│   └── test/               # 测试脚本
│
├── service/                 # 系统服务配置
│   ├── task_manager-psql.service # systemd服务
│   └── service.md          # 服务配置说明
│
├── readme/                  # 详细文档
│   ├── database.md         # 数据库配置
│   ├── docker.md           # Docker部署
│   ├── go.md               # Go开发环境
│   ├── postgresql.md       # PostgreSQL配置
│   └── 测试流程.md         # 测试流程
│
├── data/                    # 初始数据
│   ├── labors.sql          # 劳动数据
│   └── users.sql           # 用户数据
│
├── archive/                 # 归档文件
│   └── timer_frontend_overtime.js # 旧版前端代码
│
├── php/                     # 早期PHP版本代码
└── .vscode/                 # VSCode配置
```

## 开发流程
完成一个版本后上传到仓库，
使协作开发者可以拉取最新代码进行二次开发和测试。

## 许可证
本项目采用GNU General Public License v3.0许可证。更多信息请查看[`LICENSE`](LICENSE:1)文件。
