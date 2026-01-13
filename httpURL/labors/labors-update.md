# PUT /api/labors/:id

更新劳动记录

## 请求

**Method:** PUT

**URL:** `/api/labors/:id`

**Headers:**
```
Content-Type: application/json
```

**Path Parameters:**
- `id`: 劳动记录ID

**Body:**
```json
{
  "name": "项目开发更新",
  "start_at": "2023-01-01T09:00:00Z",
  "end_at": "2023-01-01T19:00:00Z",
  "weight": 1.0,
  "content": "更新后的工作内容"
}
```

## 允许更新的字段

- `name`: 工作名称
- `start_at`: 开始时间
- `end_at`: 结束时间
- `hours`: 工作时长
- `weight`: 权重
- `points`: 工分
- `worker_wechat`: 工作者微信ID
- `content`: 工作内容

## 响应

**成功响应 (200):**
```json
{
  "ok": true
}
```

## 注意事项

- 如果同时提供start_at、end_at和weight，会自动重算hours和points
- 时间字段需要是有效的RFC3339格式
- 只有登录用户才能更新记录