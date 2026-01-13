-- fname: overtime_function.sql
-- 日加班：只读 labor_daily_summary，但需要按时间顺序计算超过7小时部分的工分*0.5
-- 修复数组问题，改用字符串构建
CREATE OR REPLACE FUNCTION f_day_overtime_from_summary(p_day date, p_wechat text)
RETURNS TABLE (
  name     text,
  start_at timestamptz,
  end_at   timestamptz,
  hours    float,
  weight   float,
  points   float,
  is_overtime boolean,
  overtime_type smallint,
  content  text
) LANGUAGE plpgsql AS $$
DECLARE
  rec RECORD;
  cum_hours float := 0;
  overtime_points numeric := 0;
  total_hours_val float;
  total_points_val float;
  content_text text := '';
  overtime_details text := '';
  first_exceed boolean := true;
BEGIN
  -- 检查是否超过7小时
  SELECT total_hours, total_points INTO total_hours_val, total_points_val
  FROM labor_daily_summary
  WHERE worker_wechat = p_wechat AND day = p_day;

  IF total_hours_val <= 7 THEN
    RETURN; -- 没超就不返回行
  END IF;

  -- 构建内容开头
  content_text := E'本日需要计算加班的劳动条目：\n加班基础工分';

  -- 按时间顺序遍历劳动记录
  FOR rec IN
    SELECT l.hours, l.points, l.weight, l.start_at, l.content
    FROM labors l
    WHERE l.worker_wechat = p_wechat
      AND l.start_at::date = p_day
      AND l.is_overtime = false
    ORDER BY l.start_at
  LOOP
    IF cum_hours + rec.hours <= 7 THEN
      -- 完全在7小时内
      cum_hours := cum_hours + rec.hours;
    ELSE
      -- 超过7小时，计算超出部分
      IF cum_hours >= 7 THEN
        -- 完全超出
        overtime_points := overtime_points + rec.points;
        -- 添加到详情：完整记录的贡献
        overtime_details := overtime_details || '+' || round(rec.hours::numeric, 2) || '小时*' || rec.weight || '权重';
      ELSE
        -- 部分超出
        DECLARE
          exceed_hours float := cum_hours + rec.hours - 7;
          exceed_ratio float := exceed_hours / rec.hours;
          exceed_points float := rec.points * exceed_ratio;
        BEGIN
          overtime_points := overtime_points + exceed_points;
          -- 添加到详情：部分记录的贡献
          overtime_details := overtime_details || '+' || round(exceed_hours::numeric, 2) || '小时*' || rec.weight || '权重';
          cum_hours := cum_hours + rec.hours;
        END;
      END IF;
    END IF;
  END LOOP;

  -- 完成内容构建（使用字符串拼接）
  content_text := content_text || E'\n= (' || substring(overtime_details from 2) || ')';
  content_text := content_text || E'\n= ' || round(overtime_points::numeric, 2) || '工分';
  content_text := content_text || E'\n*0.5倍';
  content_text := content_text || E'\n-> 加班补偿工分 = ' || round(overtime_points::numeric * 0.5, 2) || '工分';

  -- 返回结果：超过7小时的工分 * 0.5
  RETURN QUERY SELECT '日加班补偿'::text,
                      p_day::timestamptz,
                      p_day::timestamptz,
                      0::float,
                      0.5::float,
                      round(overtime_points::numeric * 0.5, 2)::float,
                      true,
                      1::smallint,
                      content_text; 
END $$;

-- 返回 date 所在周周一（ISO 周一）
CREATE OR REPLACE FUNCTION f_monday(_d date) RETURNS date AS $$
SELECT date_trunc('week', _d)::date;
$$ LANGUAGE sql;

-- 返回周一到周日闭区间
CREATE OR REPLACE FUNCTION f_week_days(_mon date) RETURNS date[] AS $$
SELECT array(SELECT generate_series(_mon, _mon+6, interval '1 day')::date);
$$ LANGUAGE sql;

-- 周加班：只读 labor_weekly_summary
CREATE OR REPLACE FUNCTION f_week_overtime_from_summary(p_monday date, p_wechat text)
RETURNS TABLE (
  name     text,
  start_at timestamptz,
  end_at   timestamptz,
  hours    float,
  weight   float,
  points   float,
  is_overtime boolean,
  overtime_type smallint
) LANGUAGE sql AS $$
  SELECT '周加班补偿',
          p_monday,
          p_monday,
          0,
          2,
          total_points,              -- 累积表里已是最小天的和
          true,
          2
   FROM   labor_weekly_summary
   WHERE  worker_wechat = p_wechat
     AND  monday = p_monday
     AND  total_points > 0;         -- 有需要补偿才返回
$$;

-- 入口：传入任意日期，自动处理该日期所在周
CREATE OR REPLACE FUNCTION f_week_overtime_cover_day(_any_date date, _wechat text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
   _mon     date := f_monday(_any_date);
   _wk_days date[] := f_week_days(_mon);
   _need    int;          -- 补偿天数
   _comp_days date[];     -- 要被覆盖的实际日期
   _date_str text;
   _pts numeric;
BEGIN
   -- 1. 本周实际劳动天数（只统计正班）
   SELECT COUNT(DISTINCT day)
     INTO _need
   FROM labor_daily_summary
   WHERE worker_wechat = _wechat
     AND day = ANY(_wk_days);

   IF _need <= 5 THEN        -- 不足 6 天，无周加班
     -- 只保证删掉可能残留的“周加班补偿”记录
     DELETE FROM labors
      WHERE worker_wechat = _wechat
        AND is_overtime = true
        AND overtime_type = 2
        AND start_at::date = _mon;
     RETURN;
   END IF;

   -- 2. 取工分最少的 (need-5) 天
   SELECT array_agg(day ORDER BY total_points ASC, day ASC),
       string_agg(to_char(day, 'YYYY:MM-DD'), '/')
     INTO _comp_days, _date_str
   FROM (
     SELECT day, total_points
     FROM labor_daily_summary
     WHERE worker_wechat = _wechat
       AND day = ANY(_wk_days)
     ORDER BY total_points, day
     LIMIT _need - 5
   ) t;

   -- 3. 删掉这些天的“日加班” & 旧周加班 记录
   DELETE FROM labors
    WHERE worker_wechat = _wechat
      AND is_overtime = true
      AND ((overtime_type = 1 AND start_at::date = ANY(_comp_days))
      OR (overtime_type = 2 AND start_at::date = _mon));

   -- 4. 计算补偿工分
   SELECT SUM(total_points) INTO _pts
   FROM labor_daily_summary
   WHERE worker_wechat = _wechat
     AND day = ANY(_comp_days);

   -- 5. 插入新的“周加班补偿”
   INSERT INTO labors (name, worker_wechat, start_at, end_at,
                       hours, weight, points, is_overtime, overtime_type,content)
   VALUES ('周加班补偿',
          _wechat,
          _mon,
          _mon,
          0,
          2,
          _pts,
          true,
          2,
          _date_str);
END $$;

-- 节假日加班：读 labor_daily_summary + holidays 字典
CREATE OR REPLACE FUNCTION f_holiday_overtime_from_summary(p_day date, p_wechat text)
RETURNS TABLE (
  name     text,
  start_at timestamptz,
  end_at   timestamptz,
  hours    float,
  weight   float,
  points   float,
  is_overtime boolean,
  overtime_type smallint,
  content  text
) LANGUAGE sql AS $$
   SELECT '节假日加班补偿',
          p_day,
          p_day,
          0,                               -- 权重 0，工分直接 = 额外倍数
          0,
          round(ds.total_points * (h.multiplier-1), 2),  -- 只补“额外倍数”
          true,
          3,
          concat('(', h.multiplier, '-1)*', ds.total_points, '=', round(ds.total_points * (h.multiplier-1), 2))
   FROM   labor_daily_summary ds
   JOIN   holidays h ON h.day = p_day
   WHERE  ds.worker_wechat = p_wechat
     AND  ds.day = p_day
     AND  ds.total_points > 0;            -- 有正班才补偿
$$;