-- 成员人事功能数据库迁移 - 添加成员状态字段
-- 添加status字段到users表

-- 检查并添加status字段
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'users'
                   AND column_name = 'status'
                   AND table_schema = 'public') THEN
        ALTER TABLE users ADD COLUMN status VARCHAR(32) DEFAULT '线上';
        RAISE NOTICE 'Added status column to users table';
    ELSE
        RAISE NOTICE 'status column already exists in users table';
    END IF;
END $$;

-- 查看更新结果
SELECT id, nickname, wechat_id, role, status, department, created_at FROM users ORDER BY id;