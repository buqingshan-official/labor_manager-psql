-- 投票事项表
CREATE TABLE vote_items (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT,
    issue_id INTEGER REFERENCES issues(id) ON DELETE CASCADE,
    roles_ids INTEGER[] DEFAULT ARRAY[]::INTEGER[],  -- 票权人ID数组
    type VARCHAR(20) CHECK (type IN ('single', 'multi_single', 'multi_fixed', 'multi_unlimited')),
    status VARCHAR(20) CHECK (status IN ('draft', 'valid', 'judge', 'passed', 'failed', 'deferred', 'cancelled')),
    criteria_type VARCHAR(50),
    result TEXT,
    created_by INTEGER,
    updated_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 投票选项表
CREATE TABLE vote_options (
    id SERIAL PRIMARY KEY,
    item_id INTEGER REFERENCES vote_items(id) ON DELETE CASCADE,
    option_seq INTEGER NOT NULL, -- '选项序号，同一投票项目下唯一且连续'
    title VARCHAR(255) NOT NULL,
    content TEXT,

    -- 业务唯一约束
    CONSTRAINT unique_item_option_seq UNIQUE (item_id, option_seq)
);

-- 投票配置表
CREATE TABLE vote_configs (
    item_id INTEGER PRIMARY KEY REFERENCES vote_items(id) ON DELETE CASCADE,
    counts_visible_time VARCHAR(20) CHECK (counts_visible_time IN ('always', 'after_vote', 'after_deadline', 'never')),
    detail_visible_time VARCHAR(20) CHECK (detail_visible_time IN ('always', 'after_vote', 'after_deadline', 'never')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    deadline_at TIMESTAMP,
    modify_limit INTEGER DEFAULT 0,
    allow_abstain BOOLEAN DEFAULT TRUE,
    require_reason BOOLEAN DEFAULT FALSE,
    pass_condition JSONB,
    target_count INTEGER,
    min_choices INTEGER,
    max_choices INTEGER,
    roles_define VARCHAR(64) DEFAULT '成为正式成员&&线下已7天'
);

-- 投票记录表
CREATE TABLE vote_records (
    id SERIAL PRIMARY KEY,
    item_id INTEGER NOT NULL REFERENCES vote_items(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES users(id),
    option_seq INTEGER NOT NULL,
    value VARCHAR(10) CHECK (value IN ('for', 'against', 'abstain')),
    retime INTEGER DEFAULT 0,
    reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- 约束：每人每个选项只能投一次
    CONSTRAINT unique_item_role_option 
        UNIQUE (item_id, role_id, option_seq)

    -- 外键约束：option_seq可以不存在
    -- 当option_seq = 0 表示当前表决项的弃权票
);

-- 索引建议
-- 加速查找某议题的投票
CREATE INDEX idx_vote_items_issue ON vote_items(issue_id);
-- 快速获取某投票事项的所有选项
CREATE INDEX idx_vote_options_item ON vote_options(item_id);
-- 复合索引，支持按投票事项+投票人查找记录，优化投票历史和重复检查。
CREATE INDEX idx_vote_records_item_role ON vote_records(item_id, role_id);
-- 加速统计某选项的票数。
CREATE INDEX idx_vote_records_option ON vote_records(item_id, option_seq);


-- 变更声明
-- vote_options 添加 option_seq 字段
-- vote_configs 删除 option_id  字段