-- 意见系统 - 已读状态表
-- 创建日期: 2026-01-06
-- 描述: 记录用户阅读议题的状态，用于统计阅读百分比

CREATE TABLE IF NOT EXISTS read_status (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    issue_id BIGINT NOT NULL,
    read_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, issue_id), -- 每个用户对每个议题只有一条已读记录
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE
);

-- 添加索引
CREATE INDEX IF NOT EXISTS idx_read_status_user_id ON read_status(user_id);
CREATE INDEX IF NOT EXISTS idx_read_status_issue_id ON read_status(issue_id);