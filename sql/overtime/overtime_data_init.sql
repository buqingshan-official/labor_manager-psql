-- fname: overtime_data_init.sql
-- 从之前所有的劳动数据初始化加班数据

/* 0. 清掉所有系统加班记录 */
DELETE FROM labors WHERE is_overtime = true;

/* 1. 日加班：超 7h 就生成，不管后面谁覆盖 */
/*
INSERT INTO labors (name, worker_wechat, start_at, end_at,
                    hours, weight, points, is_overtime, overtime_type,content)
SELECT name, start_at, end_at, hours, weight, points,
       worker_wechat, is_overtime, overtime_type, content
FROM (
  SELECT d.worker_wechat, d.day, f_day_overtime_from_summary(d.day, d.worker_wechat) AS overtime_rec
  FROM labor_daily_summary d
  WHERE d.total_hours > 7
) t,
LATERAL (SELECT * FROM overtime_rec) s;
*/

/* 1. 日加班：超 7h 就生成，不管后面谁覆盖 */
INSERT INTO labors (name, worker_wechat, start_at, end_at,
                    hours, weight, points, 
                    is_overtime, overtime_type,content)
SELECT o.name, d.worker_wechat, o.start_at, o.end_at, 
                    o.hours, o.weight, o.points,
                    o.is_overtime, o.overtime_type, o.content
FROM labor_daily_summary d,
     LATERAL f_day_overtime_from_summary(d.day, d.worker_wechat) o
WHERE d.total_hours > 7;

/* 2. 周加班：>5 天则生成，并删掉对应日加班 */
DO $$
DECLARE
  r         record;
  date_str  text;   -- 拼日期串
  comp_pts  numeric;
BEGIN
  FOR r IN
    SELECT worker_wechat,
           f_monday(day) AS monday
    FROM labor_daily_summary
    GROUP BY worker_wechat, f_monday(day)
    HAVING COUNT(DISTINCT day) > 5
  LOOP
    /* ---- 拼日期串 2025:12-23/12-25 ---- */
    date_str := (
      SELECT string_agg(to_char(day, 'YYYY:MM-DD'), '/')
      FROM (
        SELECT day
        FROM labor_daily_summary
        WHERE worker_wechat = r.worker_wechat
          AND day BETWEEN r.monday AND r.monday + 6
        ORDER BY total_points ASC
        LIMIT (SELECT COUNT(*) - 5
               FROM labor_daily_summary
               WHERE worker_wechat = r.worker_wechat
                 AND day BETWEEN r.monday AND r.monday + 6)
      ) t
    );

    /* ---- 计算补偿工分 ---- */
    comp_pts := (
      SELECT SUM(total_points)
      FROM (
        SELECT total_points
        FROM labor_daily_summary
        WHERE worker_wechat = r.worker_wechat
          AND day BETWEEN r.monday AND r.monday + 6
        ORDER BY total_points ASC
        LIMIT (SELECT COUNT(*) - 5
               FROM labor_daily_summary
               WHERE worker_wechat = r.worker_wechat
                 AND day BETWEEN r.monday AND r.monday + 6)
      ) t
    );

    /* ---- 先删对应日加班 ---- */
    DELETE FROM labors
     WHERE worker_wechat = r.worker_wechat
       AND is_overtime = true
       AND overtime_type = 1
       AND start_at::date IN (
           SELECT day
           FROM labor_daily_summary
           WHERE worker_wechat = r.worker_wechat
             AND day BETWEEN r.monday AND r.monday + 6
           ORDER BY total_points ASC
           LIMIT (SELECT COUNT(*) - 5
                  FROM labor_daily_summary
                  WHERE worker_wechat = r.worker_wechat
                    AND day BETWEEN r.monday AND r.monday + 6)
       );

    /* ---- 插入周加班记录 ---- */
    INSERT INTO labors (name, worker_wechat, start_at, end_at,
                        hours, weight, points, is_overtime, overtime_type, content)
    VALUES ('周加班补偿',
            r.worker_wechat,
            r.monday,
            r.monday,
            0,
            2,
            comp_pts,
            true,
            2,
            date_str);
  END LOOP;
END $$;

/* 3. 节假日加班：生成后删掉对应日加班 */
INSERT INTO labors (name, worker_wechat, start_at, end_at,
                    hours, weight, points, is_overtime, overtime_type,content)
SELECT '节假日加班补偿',
       d.worker_wechat,
       d.day,
       d.day,
       0,
       0,
       round(d.total_points * (h.multiplier - 1), 2),
       true,
       3,
       concat('(', h.multiplier, '-1)*', d.total_points, '=', round(d.total_points * (h.multiplier - 1), 2))
FROM   labor_daily_summary d
JOIN   holidays h ON h.day = d.day
WHERE  d.total_points > 0;

-- 删掉这些节假日对应的日加班
DELETE FROM labors
WHERE is_overtime = true
  AND overtime_type = 1
  AND start_at::date IN (
      SELECT d.day
      FROM labor_daily_summary d
      JOIN holidays h ON h.day = d.day
      WHERE d.total_points > 0
  );