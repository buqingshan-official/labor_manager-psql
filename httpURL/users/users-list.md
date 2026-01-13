# GET /api/users

获取用户列表

## 请求

**Method:** GET

**URL:** `/api/users`

**Headers:**
```
Content-Type: application/json
```

**Query Parameters:** 无

## 响应

**成功响应 (200):**
```json
{
  "ok": true,
  "users": [
    {
      "id": 1,
      "nickname": "张三",
      "wechat_id": "user123",
      "role": "正式成员",
      "status": "在线",
      "department": "技术部",
      "org_position": "工程师",
      "work_position": "前端开发",
      "introduction": "负责前端开发工作",
      "created_at": "2023-01-01T10:00:00Z"
    },
    {
      "id": 2,
      "nickname": "李四",
      "wechat_id": "user456",
      "role": "实习成员",
      "status": null,
      "department": null,
      "org_position": null,
      "work_position": null,
      "introduction": null,
      "created_at": "2023-01-02T10:00:00Z"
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
- `users`: 用户列表数组
  - `id`: 用户ID
  - `nickname`: 用户昵称
  - `wechat_id`: 微信ID
  - `role`: 用户角色 ("申请成员"|"实习成员"|"正式成员"|"核心成员")
  - `status`: 用户状态 (可为null)
  - `department`: 部门 (可为null)
  - `org_position`: 组织职位 (可为null)
  - `work_position`: 工作职位 (可为null)
  - `introduction`: 个人介绍 (可为null)
  - `created_at`: 创建时间 (可为null)

## 注意事项

1. 需要用户登录后才能访问
2. 用户列表按ID升序排列