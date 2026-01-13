-- 意见表添加updated_at字段
-- 创建日期: 2026-01-09
-- 描述: 为opinions表添加updated_at字段，支持意见编辑功能

ALTER TABLE opinions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 更新现有记录的updated_at为created_at
UPDATE opinions SET updated_at = created_at WHERE updated_at IS NULL;

-- 创建更新触发器（可选）
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_opinions_updated_at 
    BEFORE UPDATE ON opinions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();