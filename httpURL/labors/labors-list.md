# GET /api/labors

获取劳动记录列表

## 请求

**Method:** GET

**URL:** `/api/labors`

**Headers:**
```
Content-Type: application/json
```

**Query Parameters:**
- `id` (可选): 劳动记录ID
- `start_dt` (可选): 开始时间 (格式: YYYY-MM-DD HH:MM:SS)
- `end_dt` (可选): 结束时间 (格式: YYYY-MM-DD HH:MM:SS)
- `wechat` (可选): 用户微信ID
- `is_overtime` (可选): 是否加班 (0或1, 或true/false)
- `limit` (可选): 限制返回数量

## 请求参数

| 参数名 | 类型 | 必需 | 说明 |
|--------|------|------|------|
| id | string | 否 | 劳动记录ID |
| start_dt | string | 否 | 开始时间过滤 |
| end_dt | string | 否 | 结束时间过滤 |
| wechat | string | 否 | 用户微信ID过滤 |
| is_overtime | string | 否 | 加班过滤 (1/true表示加班) |
| limit | string | 否 | 返回数量限制 |

## 响应

**成功响应 (200):**
```json
{
  "ok": true,
  "labors": [
    {
      "id": 1,
      "name": "项目开发",
      "worker_wechat": "user123",
      "start_at": "2023-01-01 09:00:00",
      "end_at": "2023-01-01 18:00:00",
      "weight": 1.0,
      "points": 9.0,
      "is_overtime": false,
      "content": "完成项目需求分析",
      "images": "[\"labor_1_1_2023-01-01_090000.jpg\"]",
      "nickname": "张三"
    }
  ]
}
```

**未登录响应 (401):**
```json
{
  "ok": false,
  "error": "未登录"
}
```

## 字段说明

### 响应字段
- `ok`: 请求是否成功
- `labors`: 劳动记录数组
  - `id`: 记录ID
  - `name`: 工作名称
  - `worker_wechat`: 工作者微信ID
  - `start_at`: 开始时间
  - `end_at`: 结束时间 (可为null)
  - `weight`: 权重
  - `points`: 工分
  - `is_overtime`: 是否加班
  - `content`: 工作内容
  - `images`: 图片文件名JSON数组
  - `nickname`: 用户昵称

## 过滤逻辑

1. **时间范围过滤**: 记录的开始或结束时间在指定范围内，或时间段跨越指定范围
2. **用户过滤**: 按工作者微信ID过滤
3. **加班过滤**: 按是否加班过滤
4. **ID过滤**: 精确匹配记录ID
5. **排序**: 按开始时间倒序排列

## 注意事项

1. 需要用户登录后才能访问
2. 默认返回所有符合条件的记录，按开始时间倒序排列
3. 时间范围过滤包含跨段记录