-- 成员人事功能数据库迁移 - 添加所属分部字段
-- 添加department字段到users表

-- 检查并添加department字段
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'users'
                   AND column_name = 'department'
                   AND table_schema = 'public') THEN
        ALTER TABLE users ADD COLUMN department VARCHAR(128) DEFAULT '';
        RAISE NOTICE 'Added department column to users table';
    ELSE
        RAISE NOTICE 'department column already exists in users table';
    END IF;
END $$;

-- 查看更新结果
SELECT id, nickname, wechat_id, role, department, created_at FROM users ORDER BY id;