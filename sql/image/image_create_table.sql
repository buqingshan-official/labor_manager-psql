-- labor_images
CREATE TABLE public.labor_images (
    id           SERIAL PRIMARY KEY,
    labor_id     BIGINT NOT NULL,
    image_path   VARCHAR(255) NOT NULL,
    upload_time  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 外键 + 级联删除
ALTER TABLE public.labor_images
    ADD CONSTRAINT labor_images_labor_id_fkey
    FOREIGN KEY (labor_id)
    REFERENCES public.labors(id)
    ON DELETE CASCADE;

-- 索引（原 KEY labor_id）
CREATE INDEX labor_images_labor_id_idx
    ON public.labor_images (labor_id);

-- evaluation_images
CREATE TABLE public.evaluation_images (
    id              SERIAL PRIMARY KEY,
    evaluation_id   INTEGER NOT NULL,
    image_path      VARCHAR(255) NOT NULL,
    upload_time     TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 外键 + 级联删除
ALTER TABLE public.evaluation_images
    ADD CONSTRAINT evaluation_images_evaluation_id_fkey
    FOREIGN KEY (evaluation_id)
    REFERENCES public.evaluations(id)
    ON DELETE CASCADE;

-- 索引（原 KEY evaluation_id）
CREATE INDEX evaluation_images_evaluation_id_idx
    ON public.evaluation_images (evaluation_id);