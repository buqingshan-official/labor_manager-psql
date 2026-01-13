-- 意见系统 - 议题表结构升级
-- 更新日期: 2026-01-06
-- 描述: 为议题表添加结构化内容字段，将单一content字段拆分为四个部分

-- 检查并添加新的内容字段
DO $$
BEGIN
    -- 添加提交人字段
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'issues' AND column_name = 'submitter_id') THEN
        ALTER TABLE issues ADD COLUMN submitter_id INTEGER NOT NULL DEFAULT 0;
        -- 将现有记录的submitter_id设置为proposer_id
        UPDATE issues SET submitter_id = proposer_id WHERE submitter_id = 0;
        -- 添加外键约束
        ALTER TABLE issues ADD CONSTRAINT fk_issues_submitter_id
            FOREIGN KEY (submitter_id) REFERENCES users(id);
        RAISE NOTICE 'Added submitter_id column to issues table';
    END IF;

    -- 添加表决方案字段
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'issues' AND column_name = 'voting_proposal') THEN
        ALTER TABLE issues ADD COLUMN voting_proposal TEXT;
        RAISE NOTICE 'Added voting_proposal column to issues table';
    END IF;

    -- 添加观点分析字段
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'issues' AND column_name = 'opinion_analysis') THEN
        ALTER TABLE issues ADD COLUMN opinion_analysis TEXT;
        RAISE NOTICE 'Added opinion_analysis column to issues table';
    END IF;

    -- 添加事实材料字段
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'issues' AND column_name = 'facts_materials') THEN
        ALTER TABLE issues ADD COLUMN facts_materials TEXT;
        RAISE NOTICE 'Added facts_materials column to issues table';
    END IF;

    -- 检查并添加缺失的索引
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'issues' AND indexname = 'idx_issues_proposer_id') THEN
        CREATE INDEX idx_issues_proposer_id ON issues(proposer_id);
        RAISE NOTICE 'Created index idx_issues_proposer_id';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'issues' AND indexname = 'idx_issues_submitter_id') THEN
        CREATE INDEX idx_issues_submitter_id ON issues(submitter_id);
        RAISE NOTICE 'Created index idx_issues_submitter_id';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'issues' AND indexname = 'idx_issues_status') THEN
        CREATE INDEX idx_issues_status ON issues(status);
        RAISE NOTICE 'Created index idx_issues_status';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'issues' AND indexname = 'idx_issues_type') THEN
        CREATE INDEX idx_issues_type ON issues(type);
        RAISE NOTICE 'Created index idx_issues_type';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'issues' AND indexname = 'idx_issues_voting_date') THEN
        CREATE INDEX idx_issues_voting_date ON issues(voting_date);
        RAISE NOTICE 'Created index idx_issues_voting_date';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'issues' AND indexname = 'idx_issues_created_at') THEN
        CREATE INDEX idx_issues_created_at ON issues(created_at);
        RAISE NOTICE 'Created index idx_issues_created_at';
    END IF;
END $$;