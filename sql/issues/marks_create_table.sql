-- 意见系统 - 议题标记表
-- 创建日期: 2026-01-10
-- 描述: 存储议题的标记信息，如是否值得讨论或投票

CREATE TABLE IF NOT EXISTS issue_marks (
    id SERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL,
    user_id INTEGER NOT NULL,
    name VARCHAR(64) NOT NULL,
    value SMALLINT NOT NULL CHECK (value IN (0,1)),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(issue_id, user_id, name), -- 每个用户对每个议题的每个标记只能设置一次
    FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 添加索引
CREATE INDEX IF NOT EXISTS idx_issue_marks_issue_id ON issue_marks(issue_id);
CREATE INDEX IF NOT EXISTS idx_issue_marks_user_id ON issue_marks(user_id);
CREATE INDEX IF NOT EXISTS idx_issue_marks_name ON issue_marks(name);