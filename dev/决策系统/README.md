# 议题系统 (民主决策模块)

## 项目概述

议题系统是一个嵌入劳动计时网站的民主决策模块，旨在提升布晴山成员开会的体验。通过在线征求意见、表决和投票的方式，减少非必要的会议时间，提高决策效率。该系统支持议题发布、意见收集、投票表决，并通过提醒器提供实时通知和语音播报功能。

### 核心功能
- **议题管理**：用户可以发布议题、编辑详情、上传附件，并跟踪议题状态，支持结构化内容展示
- **意见征求**：成员可在议题下提交意见，支持分类和回复，形成讨论树
- **表决系统**：支持创建投票事项、配置选项、设置截止时间、自动结果计算和判断
- **议题标记**：用户可标记议题是否值得讨论或投票，统计社区共识
- **提醒与通知**：通过手机提醒器提供语音播报和推送通知
- **进程管理**：跟踪已读人员、意见确定人员等议题进展

### 技术栈
- **后端**：Go语言开发，集成到劳动计时网站的主应用中
- **数据库**：PostgreSQL，包含9个核心数据表
- **前端**：HTML/CSS/JavaScript，使用模块化架构
- **API**：RESTful API，遵循项目接口命名规范

## 项目文件结构

### 开发文档
```
dev/议题系统/
├── README.md                            # 本文件，项目说明文档
├── 项目说明.md                          # 成本效益评估
├── 需求文档.md                          # 详细功能需求和最新更新记录
├── 议题标记.md                          # 议题标记功能说明
├── issue_marks_architecture.md          # 议题标记系统架构设计
├── implementation_todo.md               # 实施TODO列表
├── todo.md                              # 任务列表
├── 前端开发说明.md                      # 前端开发指导
├── 投票数据表设计.md                    # 投票相关数据表设计
├── 投票表决业务逻辑.md                  # 投票表决业务逻辑说明
```

### 数据库设计
```
sql/issues/
├── readme.md                            # 数据库结构总览和使用说明
├── issues_create_table.sql              # 议题主表，包含结构化内容字段
├── opinions_create_table.sql            # 意见表，支持层级回复
├── votes_create_table.sql               # 投票记录表
├── issue_marks_create_table.sql         # 议题标记表
├── favorites_create_table.sql           # 用户收藏表
├── read_status_create_table.sql         # 阅读状态跟踪表
├── attachments_create_table.sql         # 附件文件表
├── decisions_create_table.sql           # 表决结果表
├── voting_proposals_create_table.sql    # 表决方案表
├── deploy_issues_changes.sql            # 一键部署脚本
├── issues_alter_table.sql               # 表结构升级脚本
└── issues_remove_legacy_fields.sql      # 移除遗留字段脚本
```

### 后端代码
```
internal/issues/
├── opinions.go                          # 议题和意见管理API
│   ├── 议题CRUD操作
│   ├── 意见提交和管理
│   ├── 已读/收藏/标记功能
│   └── 管理功能（手动添加已读/意见）
└── vote.go                              # 投票和表决系统API
    ├── 投票事项管理
    ├── 投票选项管理
    ├── 投票配置和执行
    └── 结果计算和判断
```

### 前端代码

#### JavaScript 模块
```
static/js/
├── issueDetailPage.js                   # 议题详情页面主控制器
│   ├── IssueDetailPage 类
│   ├── 数据加载和渲染
│   ├── 事件处理和业务逻辑
│   └── 工具方法
├── voteUtil.js                          # 投票工具类
│   ├── VoteUtil 类
│   ├── 投票表单渲染和管理
│   ├── 结果统计和显示
│   └── 投票权限控制
├── opinionUtil.js                       # 意见工具类
├── issueMarkButtons.js                  # 议题标记按钮组件
├── apiUtil.js                           # API工具函数
└── 其他通用工具
```

#### HTML 页面
```
static/
├── issues.html                          # 议题列表页面
├── issue-detail.html                    # 议题详情页面
├── issue-edit.html                      # 议题编辑页面
└── 相关模态框和组件
```

#### CSS 样式
```
static/css/
├── style.css                            # 主样式文件
├── issue-marks.css                      # 议题标记相关样式
└── 其他样式文件
```

## 数据库结构

系统使用PostgreSQL数据库，包含9个核心数据表，支持完整的民主决策流程。

### 核心表关系
```
issues (议题)
├── opinions (意见) - issue_id
├── issue_marks (标记) - issue_id
├── favorites (收藏) - issue_id
├── read_status (已读) - issue_id
├── attachments (附件) - issue_id
├── decisions (表决结果) - issue_id
└── vote_items (投票事项) - issue_id    # 多选项投票系统
    ├── vote_options (投票选项) - item_id
    ├── vote_configs (投票配置) - item_id
    └── vote_records (投票记录) - item_id
```

### 主要数据表

#### issues 表 - 议题主表
- **结构化内容**：content（概述）、voting_proposal（表决方案）、opinion_analysis（观点分析）、facts_materials（事实材料）
- **基本信息**：title、is_emergency、type、status等
- **关联信息**：proposer_id、submitter_id、deputy_id、executor_id
- **业务字段**：submission_targets（JSON数组）、voting_date、read_percentage

#### opinions 表 - 意见表
- **层级回复**：parent_id 支持树状结构
- **分类管理**：category（事实材料/观点分析/方案/其他）
- **完整信息**：issue_id、user_id、content、created_at

#### votes 表 - 投票表
- **简单投票**：支持/反对两种选择
- **唯一约束**：每个用户对每个议题只能投一次票
- **审计字段**：created_at、updated_at

#### issue_marks 表 - 议题标记表
- **标记类型**：talk_worthy（值得讨论）、vote_worthy（可以投票）
- **标记值**：0（否）或1（是）
- **唯一约束**：每个用户对每个议题的每个标记只能设置一次

#### vote_items 表 - 投票事项表
- **多表决支持**：一个议题可包含多个投票事项
- **状态管理**：draft/valid/judge/passed/failed/deferred/cancelled
- **类型支持**：single（单选）、multi（多选）等

## 后端API

系统提供RESTful API，所有接口都需要用户认证。

### 议题管理API
```
GET    /api/issues              # 获取议题列表（支持筛选）
POST   /api/issues              # 创建议题
GET    /api/issues/:id          # 获取议题详情
PUT    /api/issues/:id          # 更新议题
DELETE /api/issues/:id          # 删除议题
```

### 意见管理API
```
POST   /api/issues/:id/opinions           # 提交意见
PUT    /api/issues/:id/opinions/:oid      # 更新意见
DELETE /api/issues/:id/opinions/:oid      # 删除意见
```

### 用户操作API
```
POST   /api/issues/:id/read                # 标记已读
POST   /api/issues/:id/favorite            # 收藏/取消收藏
POST   /api/issues/:id/marks               # 设置标记
GET    /api/issues/:id/marks               # 获取用户标记
GET    /api/issues/:id/marks/stats         # 获取标记统计
```

### 投票系统API
```
# 投票事项管理
POST   /api/issues/:id/vote-items                    # 创建投票事项
GET    /api/issues/:id/vote-items                    # 获取投票事项列表
PUT    /api/issues/:id/vote-items/:itemId            # 更新投票事项
DELETE /api/issues/:id/vote-items/:itemId            # 删除投票事项

# 投票选项管理
POST   /api/issues/:id/vote-items/:itemId/options     # 添加投票选项
PUT    /api/issues/:id/vote-items/:itemId/options/:oid # 更新选项
DELETE /api/issues/:id/vote-items/:itemId/options/:oid # 删除选项

# 投票执行
POST   /api/issues/:id/vote-items/:itemId/config      # 配置投票
POST   /api/issues/:id/vote-items/:itemId/vote        # 提交投票
GET    /api/issues/:id/vote-items/:itemId/results     # 获取投票结果
POST   /api/issues/:id/vote-items/:itemId/close       # 手动截至投票
POST   /api/issues/:id/vote-items/:itemId/judge       # 完成结果判断
```

## 前端结构

### 主要JavaScript类

#### IssueDetailPage 类
议题详情页面的主控制器，负责：
- 页面初始化和数据加载
- 事件绑定和处理
- 组件渲染和管理
- 业务逻辑处理

#### VoteUtil 类
投票功能的核心工具类：
- 投票数据加载和管理
- 投票表单渲染
- 结果统计显示
- 投票权限控制

#### 工具函数
- `apiUtil.js`：API调用封装
- `opinionUtil.js`：意见管理工具
- `issueMarkButtons.js`：标记按钮组件

### 页面架构
- **issues.html**：议题列表页，包含筛选和搜索功能
- **issue-detail.html**：议题详情页，集成所有功能模块
- **issue-edit.html**：议题编辑页，支持结构化内容输入

## 核心功能流程

### 1. 议题发布流程
1. 用户填写议题基本信息和结构化内容
2. 设置提交对象和表决日期
3. 可选择开启紧急会议（触发语音提醒）
4. 提交后进入"征求意见中"状态

### 2. 意见征集流程
1. 成员浏览议题并标记已读
2. 提交意见，支持分类和长文排版
3. 可对他人意见进行回复，形成讨论树
4. 系统统计已读和已确定意见的人员

### 3. 表决流程
1. 提议人创建投票事项，添加多个投票选项
2. 配置投票规则（截止时间、投票类型、判断方式等）
3. 成员在截止时间前投票，可随时修改
4. 系统自动计算结果，支持通过/未通过/暂缓等多种判断

### 4. 议题标记系统
1. 用户可标记议题是否值得讨论或投票
2. 系统统计各标记的赞同/反对人数
3. 帮助社区判断议题重要性和优先级

## 开发和部署

### 数据库初始化
```bash
# 连接PostgreSQL数据库
psql -h localhost -U username -d database_name

# 执行部署脚本
\i sql/issues/deploy_issues_changes.sql
```

### 后端集成
系统已集成到主Go应用中，通过`RegisterOpinionRoutes`和`RegisterVoteRoutes`注册API路由。

### 前端集成
相关JavaScript文件已放置在`static/js/`目录，HTML页面在`static/`目录，直接可访问。

### 开发说明
- 遵循现有的代码规范和项目结构
- API接口保持向后兼容
- 前端使用模块化设计，支持组件复用
- 数据库迁移通过SQL脚本管理

## 版本历史

### v2.1 (2026-01-06)
- 新增区分提议人和实际提交人功能
- 支持代议人提交等场景

### v2.0 (2026-01-06)
- 支持结构化议题内容（概述、表决方案、观点分析、事实材料）
- 新增议题标记功能（talk_worthy、vote_worthy）
- 前端支持完整的议题编辑和管理

### v1.0 (2026-01-06)
- 初始版本，支持结构化议题内容
- 新增三个内容字段：voting_proposal、opinion_analysis、facts_materials
- 完善意见征集和投票流程

### v0.9 (2026-01-10)
- 新增议题标记功能
- 支持talk_worthy和vote_worthy标记
- 添加标记统计和社区共识功能

## 后期开发计划
- **即时通讯交流**：议题讨论的实时聊天功能
- **AI辅助决策**：使用AI分析意见，提供建议
- **非议题讨论**：扩展到非正式讨论模块
- **移动端优化**：提升移动设备使用体验

## 许可证
本项目采用[许可证]（请参考根目录LICENSE文件）。