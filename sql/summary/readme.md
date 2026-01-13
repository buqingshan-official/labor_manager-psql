summary_create_table.sql
summary_trg.sql
summary_view.sql
summary_test.sql

# js usage:
日累积读取：
`SELECT total_hours, total_points
FROM   v_daily_summary
WHERE  worker_wechat = ? AND day = ?;`
周累积读取：
`SELECT total_hours, total_points
FROM   v_weekly_summary
WHERE  worker_wechat = ? AND monday = ?;`