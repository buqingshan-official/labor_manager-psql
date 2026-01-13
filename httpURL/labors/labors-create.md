# POST /api/labors

创建劳动记录

## 请求

**Method:** POST

**URL:** `/api/labors`

**Headers:**
```
Content-Type: application/json
```

**Body:**
```json
{
  "name": "项目开发",
  "worker_wechat": "user123",
  "start_at": "2023-01-01T09:00:00Z",
  "end_at": "2023-01-01T18:00:00Z",
  "weight": 1.0,
  "points": 9.0
}
```

## 请求参数

| 参数名 | 类型 | 必需 | 说明 |
|--------|------|------|------|
| name | string | 否 | 工作名称 (如有结束时间则必需) |
| worker_wechat | string | 是 | 工作者微信ID |
| start_at | string | 否 | 开始时间 (RFC3339格式，默认当前时间) |
| end_at | string | 否 | 结束时间 (RFC3339格式) |
| weight | number | 否 | 权重 |
| points | number | 否 | 工分 |

## 响应

**成功响应 (200):**
```json
{
  "ok": true,
  "id": 123
}
```

## 字段说明

### 请求字段
- `name`: 工作名称，如果有结束时间则必需
- `worker_wechat`: 工作者微信ID，必须与当前登录用户匹配
- `start_at`: 开始时间，RFC3339格式，默认使用当前时间
- `end_at`: 结束时间，可选
- `weight`: 权重，默认1.0
- `points`: 工分，默认0

### 响应字段
- `ok`: 请求是否成功
- `id`: 新创建的记录ID