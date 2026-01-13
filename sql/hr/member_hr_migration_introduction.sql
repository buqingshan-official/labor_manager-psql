-- 成员人事功能数据库迁移
-- 添加introduction字段到users表

-- 检查并添加introduction字段
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'users'
                   AND column_name = 'introduction'
                   AND table_schema = 'public') THEN
        ALTER TABLE users ADD COLUMN introduction TEXT DEFAULT '';
        RAISE NOTICE 'Added introduction column to users table';
    ELSE
        RAISE NOTICE 'introduction column already exists in users table';
    END IF;
END $$;

-- 为现有用户设置默认简介（如果introduction为NULL）
UPDATE users SET introduction = '' WHERE introduction IS NULL;

-- 查看更新结果
SELECT id, nickname, wechat_id, introduction FROM users ORDER BY id;