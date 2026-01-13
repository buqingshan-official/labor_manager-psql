-- 意见系统 - 意见表
-- 创建日期: 2026-01-06
-- 描述: 存储议题相关的意见，支持层级回复结构

CREATE TABLE IF NOT EXISTS opinions (
    id BIGSERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    category VARCHAR(64), -- 意见分类：事实材料、观点分析、方案、其他
    parent_id BIGINT, -- 父意见ID，支持回复功能
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (parent_id) REFERENCES opinions(id)
);

-- 添加索引
CREATE INDEX IF NOT EXISTS idx_opinions_issue_id ON opinions(issue_id);
CREATE INDEX IF NOT EXISTS idx_opinions_user_id ON opinions(user_id);
CREATE INDEX IF NOT EXISTS idx_opinions_parent_id ON opinions(parent_id);
CREATE INDEX IF NOT EXISTS idx_opinions_created_at ON opinions(created_at);