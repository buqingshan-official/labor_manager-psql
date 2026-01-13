-- 备份函数
-- 使用 dblink 将数据复制到 task_manager_back 数据库

CREATE OR REPLACE FUNCTION backup_data() RETURNS text AS $$
DECLARE
    conn_str text := 'host=127.0.0.1 port=5432 user=your_name password=your_password dbname=task_manager_back';
    insert_users text;
    insert_labors text;
    insert_evaluations text;
BEGIN
    -- 连接到备份数据库
    PERFORM dblink_connect('backup_conn', conn_str);

    -- 创建表如果不存在
    PERFORM dblink_exec('backup_conn', '
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            nickname VARCHAR(64) NOT NULL,
            wechat_id VARCHAR(128) NOT NULL UNIQUE,
            password VARCHAR(128) NOT NULL,
            created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS labors (
            id BIGSERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            worker_wechat VARCHAR(128) NOT NULL,
            start_at TIMESTAMPTZ NOT NULL,
            end_at TIMESTAMPTZ DEFAULT NULL,
            weight FLOAT DEFAULT 1,
            points FLOAT DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS evaluations (
            id SERIAL PRIMARY KEY,
            labor_id BIGINT NOT NULL,
            evaluator_id INTEGER NOT NULL,
            eval_coeff REAL NOT NULL,
            reason TEXT NOT NULL,
            evidence TEXT NOT NULL,
            created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(labor_id, evaluator_id)
        );
    ');

    -- 清空备份数据库表
    PERFORM dblink_exec('backup_conn', 'TRUNCATE TABLE evaluations CASCADE; TRUNCATE TABLE labors CASCADE; TRUNCATE TABLE users CASCADE;');

    -- 构建插入语句
    SELECT 'INSERT INTO users (id, nickname, wechat_id, password, created_at, updated_at) VALUES ' ||
           string_agg(format('(%s,%L,%L,%L,%L,%L)', id, nickname, wechat_id, password, created_at, updated_at), ',')
    INTO insert_users
    FROM users;

    SELECT 'INSERT INTO labors (id, name, worker_wechat, start_at, end_at, weight, points, created_at, updated_at) VALUES ' ||
           string_agg(format('(%s,%L,%L,%L,%L,%s,%s,%L,%L)', id, name, worker_wechat, start_at, end_at, weight, points, created_at, updated_at), ',')
    INTO insert_labors
    FROM labors;

    SELECT 'INSERT INTO evaluations (id, labor_id, evaluator_id, eval_coeff, reason, evidence, created_at, updated_at) VALUES ' ||
           string_agg(format('(%s,%s,%s,%s,%L,%L,%L,%L)', id, labor_id, evaluator_id, eval_coeff, reason, evidence, created_at, updated_at), ',')
    INTO insert_evaluations
    FROM evaluations;

    -- 执行插入
    IF insert_users IS NOT NULL THEN
        PERFORM dblink_exec('backup_conn', insert_users);
    END IF;
    IF insert_labors IS NOT NULL THEN
        PERFORM dblink_exec('backup_conn', insert_labors);
    END IF;
    IF insert_evaluations IS NOT NULL THEN
        PERFORM dblink_exec('backup_conn', insert_evaluations);
    END IF;

    -- 断开连接
    PERFORM dblink_disconnect('backup_conn');

    RETURN '备份完成';
EXCEPTION WHEN OTHERS THEN
    -- 断开连接如果出错
    PERFORM dblink_disconnect('backup_conn');
    RETURN '备份失败: ' || SQLERRM;
END;
$$ LANGUAGE plpgsql;