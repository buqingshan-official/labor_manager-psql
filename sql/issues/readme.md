# 意见系统数据库结构

## 概述

本目录包含意见系统的完整数据库结构定义，支持民主决策的完整流程：议题创建、意见征集、投票表决、结果执行。

## 文件说明
## 1. `issues_drop_tables.sql`
该脚本删除所有issues相关表

## 2. `issues_create_tables.sql`
该脚本通过`\i`命令调用现有的各个表创建脚本，实现一键部署：


### 建表脚本
- `issues_create_table.sql` - 议题主表，包含结构化内容字段

- `votes_create_table.sql` - 投票记录表
- `favorites_create_table.sql` - 用户收藏表
- `read_status_create_table.sql` - 阅读状态跟踪表
- `attachments_create_table.sql` - 附件文件表
- `decisions_create_table.sql` - 表决结果表
- 意见相关
- `opinions_create_table.sql` - 意见表，支持层级回复
- `opinions_alter_table.sql`
- 投票相关
- `votes_drop_tables.sql` - 清除之前的投票相关表
- `votes_create_tables.sql` - 最新投票相关建表语句

### 修改脚本
- `issues_alter_table.sql` - 议题表结构升级脚本，用于从旧版本迁移

### 部署脚本
- `deploy_issues_changes.sql` - 一键部署脚本，按正确顺序执行所有建表操作

## 数据库结构

### 核心表关系

```
issues (议题)
├── opinions (意见) - issue_id
├── votes (投票) - issue_id
├── favorites (收藏) - issue_id
├── read_status (已读) - issue_id
├── attachments (附件) - issue_id
└── decisions (表决结果) - issue_id

users (用户)
├── issues.proposer_id
├── issues.deputy_id
├── issues.executor_id
├── opinions.user_id
├── votes.user_id
├── favorites.user_id
├── read_status.user_id
└── attachments.uploaded_by
```

### 关键字段说明

#### issues 表
- **content**: 议题概述（必填）
- **voting_proposal**: 表决方案（可选）
- **opinion_analysis**: 观点分析（可选）
- **facts_materials**: 事实材料（可选）
- **submission_targets**: 提交对象（JSON数组）
- **status**: 议题状态（征求意见中/待表决/已通过等）

#### opinions 表
- **parent_id**: 支持层级回复结构
- **category**: 意见分类（事实材料/观点分析/方案/其他）

## 使用方法

### 新建数据库
```bash
# 连接到PostgreSQL数据库
psql -h localhost -U username -d database_name

# 执行部署脚本
\i sql/issues/deploy_issues_changes.sql
```

### 升级现有数据库
```bash
# 执行升级脚本
\i sql/issues/issues_alter_table.sql
```

## 索引优化

系统创建了以下索引以提升查询性能：

- `issues`: proposer_id, status, type, voting_date, created_at
- `opinions`: issue_id, user_id, parent_id, created_at
- `votes`: issue_id, user_id
- `favorites`: user_id, issue_id
- `read_status`: user_id, issue_id
- `attachments`: issue_id, uploaded_by

## 数据完整性

### 外键约束
- 所有关联字段都有相应的外键约束
- 级联删除确保数据一致性

### 唯一约束
- 用户对每个议题只能投一次票：`votes(issue_id, user_id)`
- 用户对每个议题只能收藏一次：`favorites(user_id, issue_id)`
- 用户对每个议题只有一条已读记录：`read_status(user_id, issue_id)`

## 注意事项

1. **执行顺序**: 必须先创建issues表，再创建其他相关表
2. **依赖关系**: 需要先创建users表（来自主系统）
3. **字符编码**: 所有文本字段使用UTF-8编码
4. **时区**: 所有时间戳使用UTC时区存储

## 版本历史

- **2026-01-06 (v2.1)**: 区分提议人和提交人
  - 新增 `submitter_id` 字段，区分议题提议人和实际提交人
  - 默认情况下 submitter_id = proposer_id
  - 支持代议人提交等场景
  - 更新相关API和前端显示

- **2026-01-06 (v2.0)**: 支持多个表决方案
  - 新增 `voting_proposals` 表，支持议题包含多个表决方案
  - 后端API新增表决方案管理接口（增删改查）
  - 前端界面支持动态添加和管理多个方案
  - 议题创建时至少需要一个有效方案

- **2026-01-06 (v1.0)**: 初始版本，支持结构化议题内容
  - 添加三个内容字段：voting_proposal, opinion_analysis, facts_materials
  - 完善索引和约束
  - 支持完整的意见征集和投票流程