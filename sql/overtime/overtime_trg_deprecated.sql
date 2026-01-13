-- fname: overtime_trg.sql
-- ② 再刷新加班记录（a 开头，后执行）
CREATE OR REPLACE FUNCTION trg_refresh_overtime_a()
RETURNS TRIGGER LANGUAGE plpgsql AS $
DECLARE
  v_day    date;
  v_monday date;
  v_wechat text;
BEGIN
  -- 只处理非加班记录的变化，避免递归触发
  IF (TG_OP = 'INSERT' AND NEW.is_overtime) OR (TG_OP = 'UPDATE' AND NEW.is_overtime) THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'DELETE' AND OLD.is_overtime THEN
    RETURN NULL;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_day    := OLD.start_at::date;
    v_wechat := OLD.worker_wechat;
  ELSE
    v_day    := NEW.start_at::date;
    v_wechat := NEW.worker_wechat;
  END IF;
  v_monday := date_trunc('week', v_day + 1)::date;

  -- 1. 清掉系统生成的日/周/节假日加班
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

  RETURN NULL;
END $$;