-- 存储相关的保存的图片文件名列表
-- 图片文件名列表，存储相关的保存的图片文件名
ALTER TABLE labors
   ADD COLUMN IF NOT EXISTS images text;

-- 为evaluation表添加图片文件名列
ALTER TABLE public.evaluations
   ADD COLUMN IF NOT EXISTS images text;