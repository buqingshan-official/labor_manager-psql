-- 意见系统数据库创建脚本
-- 执行日期: 2026-01-10
-- 版本: v2.2 (包含所有issues相关表)
-- 描述: 一键创建所有issues相关表，按正确顺序执行
-- 执行顺序: 先创建issues表，再创建其他相关表

-- 1. 创建议题主表（包含函数和触发器）
\i sql/issues/issues_create_table.sql
\i sql/issues/issues_alter_table.sql
\i sql/issues/issues_remove_legacy_fields.sql

-- 2. 创建意见表
\i sql/issues/opinions_create_table.sql
\i sql/issues/opinions_alter_table.sql

-- 3. 创建收藏表
\i sql/issues/favorites_create_table.sql

-- 4. 创建已读状态表
\i sql/issues/read_status_create_table.sql

-- 5. 创建附件表
\i sql/issues/attachments_create_table.sql

-- 7. 创建议题标记表
\i sql/issues/marks_create_table.sql

-- 8. 创建投票相关表
\i sql/issues/votes_create_tables.sql

-- 9. 输出完成信息
DO $$
BEGIN
    RAISE NOTICE '所有issues相关表创建完成';
    RAISE NOTICE '创建的表: issues, opinions, favorites, read_status, attachments, issue_marks, vote_items, vote_options, vote_configs, vote_records';
    RAISE NOTICE '所有索引、触发器和约束已创建';
END $$;