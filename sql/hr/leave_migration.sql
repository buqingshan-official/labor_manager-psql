-- 休假功能数据库迁移
-- 创建休假记录表

-- 创建休假记录表（如果不存在）
CREATE TABLE IF NOT EXISTS leave_records (
    id BIGSERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    leave_date DATE NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT '休假空闲', -- 休假空闲, 休假加班
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引（如果不存在）
CREATE INDEX IF NOT EXISTS idx_leave_records_user_id ON leave_records(user_id);
CREATE INDEX IF NOT EXISTS idx_leave_records_leave_date ON leave_records(leave_date);
CREATE INDEX IF NOT EXISTS idx_leave_records_status ON leave_records(status);