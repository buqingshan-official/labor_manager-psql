SELECT 
    l.name as labor_name,
    u.nickname,
    DATE(l.start_at) as start_date,
    DATE(l.updated_at) as update_date
FROM public.labors l
JOIN public.users u ON l.worker_wechat = u.wechat_id
WHERE DATE_TRUNC('day', l.updated_at) != DATE_TRUNC('day', l.start_at)
  AND l.updated_at IS NOT NULL
ORDER BY l.updated_at DESC;