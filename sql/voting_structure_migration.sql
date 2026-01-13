-- 表决结构重构迁移脚本
-- 将单一的表决方案改为：议题 -> 表决项 -> 方案 的三层结构

-- 1. 创建表决项表
CREATE TABLE vote_items (
    id SERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    vote_type VARCHAR(50) DEFAULT 'single_choice', -- single_choice, multiple_choice, approval
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. 重命名现有的表决方案表
ALTER TABLE voting_proposals RENAME TO voting_proposals_old;

-- 3. 创建新的表决方案表
CREATE TABLE voting_proposals (
    id SERIAL PRIMARY KEY,
    vote_item_id BIGINT NOT NULL REFERENCES vote_items(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    content TEXT,
    created_by INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. 为每个现有议题创建一个默认的表决项
INSERT INTO vote_items (issue_id, title, description, vote_type)
SELECT id, '表决事项', '', 'single_choice' FROM issues;

-- 5. 将现有的表决方案迁移到新的结构
INSERT INTO voting_proposals (vote_item_id, title, content, created_by, created_at, updated_at)
SELECT
    vi.id,
    vpo.title,
    vpo.content,
    vpo.created_by,
    vpo.created_at,
    vpo.updated_at
FROM voting_proposals_old vpo
JOIN vote_items vi ON vi.issue_id = (
    SELECT issue_id FROM voting_proposals_old vpo2
    WHERE vpo2.id = vpo.id
    LIMIT 1
);

-- 6. 删除旧表
DROP TABLE voting_proposals_old;

-- 7. 创建索引
CREATE INDEX idx_vote_items_issue_id ON vote_items(issue_id);
CREATE INDEX idx_voting_proposals_vote_item_id ON voting_proposals(vote_item_id);
CREATE INDEX idx_voting_proposals_created_by ON voting_proposals(created_by);

-- 8. 添加更新触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_vote_items_updated_at
    BEFORE UPDATE ON vote_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_voting_proposals_updated_at
    BEFORE UPDATE ON voting_proposals
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();