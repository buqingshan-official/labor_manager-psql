-- 删除所有issues相关表
-- 注意：按外键依赖顺序删除，先删除有外键的表，再删除被引用的表

-- 删除触发器
DROP TRIGGER IF EXISTS trg_decisions_updated ON decisions;
DROP TRIGGER IF EXISTS trg_issues_updated ON issues;

-- 删除函数
DROP FUNCTION IF EXISTS set_updated_at();

-- 删除投票相关表（按依赖顺序）
DROP TABLE IF EXISTS vote_records;
DROP TABLE IF EXISTS vote_configs;
DROP TABLE IF EXISTS vote_options;
DROP TABLE IF EXISTS vote_items;

-- 删除意见相关表
DROP TABLE IF EXISTS opinions;

-- 删除收藏表
DROP TABLE IF EXISTS favorites;

-- 删除已读状态表
DROP TABLE IF EXISTS read_status;

-- 删除附件表
DROP TABLE IF EXISTS attachments;

-- 删除表决结果表
DROP TABLE IF EXISTS decisions;

-- 删除议题标记表
DROP TABLE IF EXISTS issue_marks;

-- 删除旧版投票表
DROP TABLE IF EXISTS votes;

-- 删除表决方案表
DROP TABLE IF EXISTS voting_proposals;

-- 最后删除议题主表
DROP TABLE IF EXISTS issues;