-- 成员人事功能数据库迁移
-- 添加role字段到users表

-- 检查并添加role字段
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'users'
                   AND column_name = 'role'
                   AND table_schema = 'public') THEN
        ALTER TABLE users ADD COLUMN role VARCHAR(32) DEFAULT '实习成员';
        RAISE NOTICE 'Added role column to users table';
    ELSE
        RAISE NOTICE 'role column already exists in users table';
    END IF;
END $$;

-- 为现有用户设置默认角色（如果role为NULL）
UPDATE users SET role = '实习成员' WHERE role IS NULL;

-- 查看更新结果
SELECT id, nickname, wechat_id, role, created_at FROM users ORDER BY id;