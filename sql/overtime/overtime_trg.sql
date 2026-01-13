-- fname: overtime_trg.sql
-- ② 再刷新加班记录（a 开头，后执行）
CREATE OR REPLACE FUNCTION trg_refresh_overtime_a()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_days   date[];
  v_wechat text;
  v_day    date;
  v_monday date;
BEGIN
  -- 只处理非加班记录的变化，避免递归触发
  IF (TG_OP = 'INSERT' AND NEW.is_overtime) OR (TG_OP = 'UPDATE' AND NEW.is_overtime) THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'DELETE' AND OLD.is_overtime THEN
    RETURN NULL;
  END IF;

  -- 确定需要重算的日期
  IF TG_OP = 'DELETE' THEN
    v_days := ARRAY[OLD.start_at::date];
    v_wechat := OLD.worker_wechat;
  ELSIF TG_OP = 'INSERT' THEN
    v_days := ARRAY[NEW.start_at::date];
    v_wechat := NEW.worker_wechat;
  ELSE -- UPDATE
    -- 如果日期改变，需要重算两个日期
    v_days := ARRAY[OLD.start_at::date];
    IF OLD.start_at::date != NEW.start_at::date THEN
      v_days := v_days || NEW.start_at::date;
    END IF;
    v_wechat := NEW.worker_wechat;
  END IF;

  -- 对每个需要重算的日期执行加班计算
  FOREACH v_day IN ARRAY v_days LOOP
    v_monday := date_trunc('week', v_day + 1)::date;

    -- 1. 清掉该日期的系统生成的日/周/节假日加班
    DELETE FROM labors
     WHERE worker_wechat = v_wechat
       AND is_overtime = true
       AND (
            (overtime_type = 1 AND start_at::date = v_day) OR
            (overtime_type = 2 AND start_at::date = v_monday) OR
            (overtime_type = 3 AND start_at::date = v_day)
           );

    -- 2. 重新插入三种加班（全部读累积表）
    -- 2.1 日加班
    INSERT INTO labors(name,start_at,end_at,hours,weight,points,
                       worker_wechat,is_overtime,overtime_type,content)
    SELECT name, start_at, end_at, hours, weight, points,
           v_wechat::text, is_overtime, overtime_type, content
    FROM f_day_overtime_from_summary(v_day, v_wechat);

    -- 2.2 周加班
    PERFORM f_week_overtime_cover_day(v_day, v_wechat);

    -- 2.3 节假日加班
    INSERT INTO labors(name,start_at,end_at,hours,weight,points,
                       worker_wechat,is_overtime,overtime_type,content)
    SELECT name, start_at, end_at, hours, weight, points,
           v_wechat::text, is_overtime, overtime_type, content
    FROM f_holiday_overtime_from_summary(v_day, v_wechat);
  END LOOP;

  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS a_refresh_overtime ON labors;
CREATE TRIGGER a_refresh_overtime
AFTER INSERT OR UPDATE OR DELETE ON labors
FOR EACH ROW
EXECUTE FUNCTION trg_refresh_overtime_a();