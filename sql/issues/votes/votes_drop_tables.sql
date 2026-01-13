-- 清除投票相关表
-- 注意：先drop有外键依赖的表，后drop被依赖的表

-- 现有表（基于数据库查询）
DROP TABLE IF EXISTS votes;
DROP TABLE IF EXISTS voting_proposals;
DROP TABLE IF EXISTS vote_items;

-- 新设计表
DROP TABLE IF EXISTS vote_records;
DROP TABLE IF EXISTS vote_configs;
DROP TABLE IF EXISTS vote_options;
DROP TABLE IF EXISTS vote_items;