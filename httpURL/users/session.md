# GET /api/session

获取当前用户会话信息

## 请求

**Method:** GET

**URL:** `/api/session`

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
  "session": {
    "id": 1,
    "wechat_id": "user123",
    "nickname": "张三",
    "role": "正式成员",
    "status": "在线",
    "department": "技术部",
    "org_position": "工程师",
    "work_position": "前端开发",
    "introduction": "负责前端开发工作"
  }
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
- `session`: 用户会话信息 (未登录时为null)
  - `id`: 用户ID
  - `wechat_id`: 微信ID
  - `nickname`: 用户昵称
  - `role`: 用户角色 ("实习成员"|"正式成员"|"核心成员")
  - `status`: 用户状态
  - `department`: 部门
  - `org_position`: 组织职位
  - `work_position`: 工作职位
  - `introduction`: 个人介绍