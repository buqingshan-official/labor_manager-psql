# PUT /api/users/:id

更新用户信息

## 请求

**Method:** PUT

**URL:** `/api/users/:id`

**Headers:**
```
Content-Type: application/json
```

**Path Parameters:**
- `id`: 用户ID (整数)

**Body:**
```json
{
  "role": "正式成员",
  "status": "在线",
  "department": "技术部",
  "org_position": "工程师",
  "work_position": "前端开发",
  "introduction": "负责前端开发工作",
  "created_at": "2023-01-01T10:00:00Z"
}
```

## 请求参数

| 参数名 | 类型 | 必需 | 说明 |
|--------|------|------|------|
| role | string | 否 | 用户角色 ("实习成员"|"正式成员"|"核心成员") |
| status | string | 否 | 用户状态 (可为null表示清空) |
| department | string | 否 | 部门 (可为null表示清空) |
| org_position | string | 否 | 组织职位 (可为null表示清空) |
| work_position | string | 否 | 工作职位 (可为null表示清空) |
| introduction | string | 否 | 个人介绍 (可为null表示清空) |
| created_at | string | 否 | 创建时间 (RFC3339格式，可为空字符串表示清空) |

## 响应

**成功响应 (200):**
```json
{
  "ok": true,
  "message": "用户更新成功"
}
```

**错误响应 (400):**
```json
{
  "ok": false,
  "error": "无效的用户ID"
}
```
或
```json
{
  "ok": false,
  "error": "无效的成员权限值"
}
```
或
```json
{
  "ok": false,
  "error": "没有需要更新的字段"
}
```

**错误响应 (401):**
```json
{
  "ok": false,
  "error": "未登录"
}
```

**错误响应 (500):**
```json
{
  "ok": false,
  "error": "更新用户失败"
}
```

## 字段说明

### 请求字段
- `role`: 用户角色，只接受特定值
- `status`: 用户状态，可为空字符串清空
- `department`: 部门，可为空字符串清空
- `org_position`: 组织职位，可为空字符串清空
- `work_position`: 工作职位，可为空字符串清空
- `introduction`: 个人介绍，可为空字符串清空
- `created_at`: 创建时间，RFC3339格式，可为空字符串清空

### 响应字段
- `ok`: 请求是否成功
- `message`: 成功消息
- `error`: 错误信息

## 注意事项

1. 需要用户登录后才能访问
2. 只有提供的字段会被更新，未提供的字段保持不变
3. 字符串字段可通过传入空字符串来清空值