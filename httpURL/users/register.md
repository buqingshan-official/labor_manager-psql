# POST /api/register

用户注册

## 请求

**Method:** POST

**URL:** `/api/register`

**Headers:**
```
Content-Type: application/json
```

**Body:**
```json
{
  "wechat": "user123",
  "nickname": "张三",
  "password": "password123"
}
```

## 请求参数

| 参数名 | 类型 | 必需 | 说明 |
|--------|------|------|------|
| wechat | string | 是 | 用户微信ID |
| nickname | string | 否 | 用户昵称 (若为空则使用wechat作为默认值) |
| password | string | 是 | 用户密码 |

## 响应

**成功响应 (200):**
```json
{
  "ok": true
}
```

**错误响应 (400):**
```json
{
  "ok": false,
  "error": "参数错误"
}
```

**错误响应 (500):**
```json
{
  "ok": false,
  "error": "注册失败"
}
```

## 字段说明

### 请求字段
- `wechat`: 用户的微信ID，用于唯一标识用户
- `nickname`: 用户昵称，如果不提供则使用wechat作为默认值
- `password`: 用户密码，会使用bcrypt进行加密存储

### 响应字段
- `ok`: 请求是否成功
- `error`: 错误信息

## 注意事项

1. 新注册用户的角色默认为"申请成员"
2. 密码会使用bcrypt进行加密存储