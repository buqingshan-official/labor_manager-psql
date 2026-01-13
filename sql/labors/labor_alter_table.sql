-- 工时物理列
ALTER TABLE labors
  ADD COLUMN IF NOT EXISTS hours numeric(8,2);

-- 初始化工时数据
UPDATE labors
SET hours = ROUND(EXTRACT(EPOCH FROM (end_at - start_at))/3600, 2)
WHERE end_at IS NOT NULL
  AND hours IS NULL;

-- 劳动内容字段
ALTER TABLE labors
  ADD COLUMN IF NOT EXISTS content text;

