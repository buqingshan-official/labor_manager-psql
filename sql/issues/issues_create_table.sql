-- 意见系统 - 议题表
-- 创建日期: 2026-01-06
-- 描述: 存储民主决策议题的完整信息

CREATE TABLE IF NOT EXISTS issues (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    is_emergency BOOLEAN DEFAULT FALSE,
    type VARCHAR(64) NOT NULL,
    content TEXT NOT NULL,
    voting_proposal TEXT, -- 表决方案
    opinion_analysis TEXT, -- 观点分析
    facts_materials TEXT, -- 事实材料
    proposer_id INTEGER NOT NULL, -- 提议人ID
    submitter_id INTEGER NOT NULL, -- 实际提交人ID
    deputy_id INTEGER,
    submission_targets TEXT NOT NULL, -- JSON array
    voting_date DATE NOT NULL,
    status VARCHAR(64) NOT NULL,
    decision_history TEXT, -- JSON
    read_percentage REAL DEFAULT 0,
    executor_id INTEGER,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (proposer_id) REFERENCES users(id),
    FOREIGN KEY (submitter_id) REFERENCES users(id),
    FOREIGN KEY (deputy_id) REFERENCES users(id),
    FOREIGN KEY (executor_id) REFERENCES users(id)
);

-- 创建更新触发器
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_issues_updated
    BEFORE UPDATE ON issues
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- 添加索引以提升查询性能
CREATE INDEX IF NOT EXISTS idx_issues_proposer_id ON issues(proposer_id);
CREATE INDEX IF NOT EXISTS idx_issues_submitter_id ON issues(submitter_id);
CREATE INDEX IF NOT EXISTS idx_issues_status ON issues(status);
CREATE INDEX IF NOT EXISTS idx_issues_type ON issues(type);
CREATE INDEX IF NOT EXISTS idx_issues_voting_date ON issues(voting_date);
CREATE INDEX IF NOT EXISTS idx_issues_created_at ON issues(created_at);