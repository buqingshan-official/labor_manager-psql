-- fname: evaluation_create_table.sql
-- 1. 建表
CREATE TABLE IF NOT EXISTS public.evaluations (
    id            SERIAL PRIMARY KEY,
    labor_id      BIGINT  NOT NULL,
    evaluator_id  INTEGER NOT NULL,
    eval_coeff    REAL    NOT NULL,
    reason        TEXT    NOT NULL,
    evidence      TEXT    NOT NULL,
    created_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. 唯一约束（原 labor_evaluator 联合唯一）
ALTER TABLE public.evaluations
    ADD CONSTRAINT evaluations_labor_evaluator_unique
    UNIQUE (labor_id, evaluator_id);

-- 3. 外键 + 级联删除（原 ON DELETE CASCADE）
ALTER TABLE public.evaluations
    ADD CONSTRAINT evaluations_labor_id_fkey
    FOREIGN KEY (labor_id)
    REFERENCES public.labors(id)
    ON DELETE CASCADE;

-- 4. 触发器：实现 “ON UPDATE CURRENT_TIMESTAMP”
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at := CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_evaluations_updated ON public.evaluations;
CREATE TRIGGER trg_evaluations_updated
    BEFORE UPDATE ON public.evaluations
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- 5. 序列当前值（原 AUTO_INCREMENT=2）
SELECT setval('evaluations_id_seq', 2, false);   -- 2 是下一位