-- 成员人事功能数据库迁移 - 添加组织职务和工作职务字段
-- 添加org_position和work_position字段到users表

-- 检查并添加org_position字段
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'users'
                   AND column_name = 'org_position'
                   AND table_schema = 'public') THEN
        ALTER TABLE users ADD COLUMN org_position VARCHAR(128) DEFAULT '';
        RAISE NOTICE 'Added org_position column to users table';
    ELSE
        RAISE NOTICE 'org_position column already exists in users table';
    END IF;
END $$;

-- 检查并添加work_position字段
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'users'
                   AND column_name = 'work_position'
                   AND table_schema = 'public') THEN
        ALTER TABLE users ADD COLUMN work_position VARCHAR(128) DEFAULT '';
        RAISE NOTICE 'Added work_position column to users table';
    ELSE
        RAISE NOTICE 'work_position column already exists in users table';
    END IF;
END $$;

-- 查看更新结果
SELECT id, nickname, wechat_id, role, department, org_position, work_position, created_at FROM users ORDER BY id;