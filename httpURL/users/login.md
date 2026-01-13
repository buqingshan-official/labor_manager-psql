# POST /api/login

用户登录

## 请求

**Method:** POST

**URL:** `/api/login`

**Headers:**
```
Content-Type: application/json
```

**Body:**
```json
{
  "wechat": "user123",
  "password": "password123"
}
```

## 请求参数

| 参数名 | 类型 | 必需 | 说明 |
|--------|------|------|------|
| wechat | string | 是 | 用户微信ID |
| password | string | 是 | 用户密码 (支持明文或hash) |

## 响应

**成功响应 (200):**
```json
{
  "ok": true,
  "nickname": "张三"
}
```

**错误响应 (400):**
```json
{
  "ok": false,
  "error": "参数错误"
}
```

**错误响应 (401):**
```json
{
  "ok": false,
  "error": "用户不存在"
}
```
或
```json
{
  "ok": false,
  "error": "密码错误"
}
```

## 字段说明

### 请求字段
- `wechat`: 用户的微信ID，用于唯一标识用户
- `password`: 用户密码，支持明文和bcrypt hash格式

### 响应字段
- `ok`: 请求是否成功
- `nickname`: 登录成功的用户昵称
- `error`: 错误信息

## 注意事项

1. 密码验证兼容明文和bcrypt hash两种格式
2. 登录成功后会在会话中存储用户信息