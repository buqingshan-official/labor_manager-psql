-- ① 先刷新累积表（z 开头，保证先执行）
CREATE OR REPLACE FUNCTION trg_refresh_summary_z()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_day    date;
  v_monday date;
  v_wechat text;
BEGIN
  IF TG_OP = 'DELETE' THEN
  IF OLD.is_overtime THEN RETURN NULL; END IF;   -- 系统加班行直接跳过
    v_day    := OLD.start_at::date;
    v_wechat := OLD.worker_wechat;
  ELSE
    -- INSERT / UPDATE branch
    IF NEW.is_overtime THEN RETURN NULL; END IF;   -- 系统加班行直接跳过
    v_day    := NEW.start_at::date;
    v_wechat := NEW.worker_wechat;
  END IF;
  v_monday := date_trunc('week', v_day + 1)::date;

  PERFORM f_refresh_daily(v_day, v_wechat);
  PERFORM f_refresh_weekly(v_monday, v_wechat);

  RETURN NULL;   -- AFTER 触发器
END $$;

DROP TRIGGER IF EXISTS z_refresh_summary ON labors;
CREATE TRIGGER z_refresh_summary
AFTER INSERT OR UPDATE OR DELETE ON labors
FOR EACH ROW
EXECUTE FUNCTION trg_refresh_summary_z();