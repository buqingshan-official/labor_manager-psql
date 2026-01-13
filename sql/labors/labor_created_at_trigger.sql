-- 为labors表创建created_at触发器
-- 确保插入时created_at字段自动填写当前时间戳

-- 创建触发器函数
CREATE OR REPLACE FUNCTION set_created_at()
RETURNS TRIGGER AS $$
BEGIN
    -- 如果created_at为空，设置为当前时间戳
    IF NEW.created_at IS NULL THEN
        NEW.created_at = CURRENT_TIMESTAMP;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建BEFORE INSERT触发器
DROP TRIGGER IF EXISTS trg_labors_created_at ON labors;
CREATE TRIGGER trg_labors_created_at
BEFORE INSERT ON labors
FOR EACH ROW
EXECUTE FUNCTION set_created_at();

-- 为现有NULL记录设置created_at
UPDATE labors SET created_at = start_at WHERE created_at IS NULL;
