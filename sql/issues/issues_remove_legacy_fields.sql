-- 意见系统 - 移除议题表的遗留字段
-- 更新日期: 2026-01-10
-- 描述: 移除旧的人员列表数组字段，因为已迁移到新的issue_marks表

DO $$
BEGIN
    -- 检查并移除旧的人员列表字段
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'issues' AND column_name = 'public_discussion_worthy') THEN
        ALTER TABLE issues DROP COLUMN public_discussion_worthy;
        RAISE NOTICE 'Removed public_discussion_worthy column from issues table';
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'issues' AND column_name = 'no_public_discussion_value') THEN
        ALTER TABLE issues DROP COLUMN no_public_discussion_value;
        RAISE NOTICE 'Removed no_public_discussion_value column from issues table';
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'issues' AND column_name = 'approve_convention_vote') THEN
        ALTER TABLE issues DROP COLUMN approve_convention_vote;
        RAISE NOTICE 'Removed approve_convention_vote column from issues table';
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'issues' AND column_name = 'oppose_convention_vote') THEN
        ALTER TABLE issues DROP COLUMN oppose_convention_vote;
        RAISE NOTICE 'Removed oppose_convention_vote column from issues table';
    END IF;

END $$;