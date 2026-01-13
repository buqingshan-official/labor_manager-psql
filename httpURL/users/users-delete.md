# DELETE /api/users/:id

删除用户

## 请求

**Method:** DELETE

**URL:** `/api/users/:id`

**Headers:**
```
Content-Type: application/json
```

**Path Parameters:**
- `id`: 用户ID (整数)

**Body:** 无

## 响应

**成功响应 (200):**
```json
{
  "ok": true,
  "message": "用户删除成功"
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
  "error": "不能删除自己"
}
```

**错误响应 (401):**
```json
{
  "ok": false,
  "error": "未登录"
}
```

**错误响应 (403):**
```json
{
  "ok": false,
  "error": "无权限"
}
```

**错误响应 (404):**
```json
{
  "ok": false,
  "error": "用户不存在"
}
```

**错误响应 (500):**
```json
{
  "ok": false,
  "error": "删除失败"
}
```

## 权限要求

- 必须是已登录用户
- 只有核心成员才能删除用户
- 不能删除自己的账号

## 字段说明

### 响应字段
- `ok`: 请求是否成功
- `message`: 成功消息
- `error`: 错误信息

## 注意事项

1. 只有核心成员才有权限删除用户
2. 用户不能删除自己的账号
3. 删除操作会永久删除用户记录