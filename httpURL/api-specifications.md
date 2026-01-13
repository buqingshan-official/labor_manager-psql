# HTTP API 详细规格文档

本文档提供所有HTTP API接口的详细请求和响应规格。

## 1. 用户认证管理

### GET /api/session

**获取当前用户会话信息**

**请求:**
```http
GET /api/session
Content-Type: application/json
```

**响应 (200):**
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

### POST /api/login

**用户登录**

**请求:**
```http
POST /api/login
Content-Type: application/json

{
  "wechat": "user123",
  "password": "password123"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "nickname": "张三"
}
```

### POST /api/register

**用户注册**

**请求:**
```http
POST /api/register
Content-Type: application/json

{
  "wechat": "user123",
  "nickname": "张三",
  "password": "password123"
}
```

**响应 (200):**
```json
{
  "ok": true
}
```

## 2. 成员记录管理

### GET /api/users

**获取用户列表**

**请求:**
```http
GET /api/users
Content-Type: application/json
```

**响应 (200):**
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
    }
  ]
}
```

### PUT /api/users/:id

**更新用户信息**

**请求:**
```http
PUT /api/users/1
Content-Type: application/json

{
  "role": "正式成员",
  "status": "在线",
  "department": "技术部"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "message": "用户更新成功"
}
```

### DELETE /api/users/:id

**删除用户**

**请求:**
```http
DELETE /api/users/1
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "message": "用户删除成功"
}
```

## 3. 劳动记录管理

### GET /api/labors

**获取劳动记录列表**

**查询参数:**
- `id`: 记录ID
- `start_dt`: 开始时间
- `end_dt`: 结束时间
- `wechat`: 用户微信ID
- `is_overtime`: 是否加班
- `limit`: 数量限制

**请求:**
```http
GET /api/labors?start_dt=2023-01-01&end_dt=2023-01-31&wechat=user123
Content-Type: application/json
```

**响应 (200):**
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

### POST /api/labors

**创建劳动记录**

**请求:**
```http
POST /api/labors
Content-Type: application/json

{
  "name": "项目开发",
  "worker_wechat": "user123",
  "start_at": "2023-01-01T09:00:00Z",
  "end_at": "2023-01-01T18:00:00Z",
  "weight": 1.0,
  "points": 9.0
}
```

**响应 (200):**
```json
{
  "ok": true,
  "id": 123
}
```

### PUT /api/labors/:id

**更新劳动记录**

**请求:**
```http
PUT /api/labors/123
Content-Type: application/json

{
  "name": "项目开发更新",
  "content": "更新后的工作内容"
}
```

**响应 (200):**
```json
{
  "ok": true
}
```

### DELETE /api/labors/:id

**删除劳动记录**

**请求:**
```http
DELETE /api/labors/123
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true
}
```

### GET /api/summary/daily

**日工时汇总**

**查询参数:**
- `day`: 日期 (格式: YYYY-MM-DD)

**请求:**
```http
GET /api/summary/daily?day=2023-01-01
Content-Type: application/json
```

**响应 (200):**
```json
{
  "rows": [
    {
      "worker_wechat": "user123",
      "day": "2023-01-01",
      "total_hours": 9.0,
      "total_points": 9.0,
      "updated_at": "2023-01-01T19:00:00Z"
    }
  ]
}
```

## 4. 评价记录管理

### GET /api/evaluations

**获取评价记录列表**

**查询参数:**
- `labor_id`: 劳动记录ID (可选)

**请求:**
```http
GET /api/evaluations?labor_id=123
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "evaluations": [
    {
      "id": 1,
      "labor_id": 123,
      "evaluator_id": 1,
      "eval_coeff": 1.2,
      "reason": "工作质量优秀",
      "evidence": "按时完成任务",
      "images": "[]",
      "created_at": "2023-01-01T10:00:00Z",
      "updated_at": "2023-01-01T10:00:00Z"
    }
  ]
}
```

### POST /api/evaluations

**创建或更新评价记录**

**请求:**
```http
POST /api/evaluations
Content-Type: application/json

{
  "labor_id": 123,
  "eval_coeff": 1.2,
  "reason": "工作质量优秀",
  "evidence": "按时完成任务"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "id": 1
}
```

### DELETE /api/evaluations/:id

**删除评价记录**

**请求:**
```http
DELETE /api/evaluations/1
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true
}
```

## 5. 议题管理

### POST /api/issues

**创建议题**

**请求:**
```http
POST /api/issues
Content-Type: application/json

{
  "title": "新项目需求讨论",
  "is_emergency": false,
  "type": "决策",
  "content": "讨论新项目的技术选型",
  "proposer_id": 1,
  "submission_targets": "全体成员",
  "voting_date": "2023-01-15"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "id": 1
}
```

### GET /api/issues

**获取议题列表**

**查询参数:**
- `status`: 状态过滤
- `type`: 类型过滤

**请求:**
```http
GET /api/issues?status=征求意见中&type=决策
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "issues": [
    {
      "id": 1,
      "title": "新项目需求讨论",
      "is_emergency": false,
      "type": "决策",
      "status": "征求意见中",
      "voting_date": "2023-01-15",
      "created_at": "2023-01-01T10:00:00Z",
      "proposer_name": "张三",
      "is_read": true
    }
  ]
}
```

### GET /api/issues/:issueId

**获取议题详情**

**请求:**
```http
GET /api/issues/1
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "issue": {
    "id": 1,
    "title": "新项目需求讨论",
    "is_emergency": false,
    "type": "决策",
    "content": "讨论新项目的技术选型",
    "status": "征求意见中",
    "submission_targets": "全体成员",
    "voting_date": "2023-01-15",
    "is_read": true,
    "created_at": "2023-01-01T10:00:00Z"
  },
  "opinions": [
    {
      "id": 1,
      "content": "建议使用React",
      "category": "技术建议",
      "created_at": "2023-01-01T11:00:00Z",
      "author": "李四"
    }
  ],
  "user_vote": "同意"
}
```

### PUT /api/issues/:issueId

**更新议题**

**请求:**
```http
PUT /api/issues/1
Content-Type: application/json

{
  "title": "更新后的标题",
  "content": "更新后的内容"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "message": "议题更新成功"
}
```

### DELETE /api/issues/:issueId

**删除议题**

**请求:**
```http
DELETE /api/issues/1
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "message": "议题删除成功"
}
```

## 6. 意见管理

### POST /api/issues/:issueId/opinions

**提交意见**

**请求:**
```http
POST /api/issues/1/opinions
Content-Type: application/json

{
  "content": "我同意这个方案",
  "category": "同意",
  "parent_id": null
}
```

**响应 (200):**
```json
{
  "ok": true,
  "message": "意见提交成功"
}
```

### PUT /api/issues/:issueId/opinions/:opinionId

**更新意见**

**请求:**
```http
PUT /api/issues/1/opinions/1
Content-Type: application/json

{
  "content": "更新后的意见内容",
  "category": "修改"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "message": "意见更新成功"
}
```

### DELETE /api/issues/:issueId/opinions/:opinionId

**删除意见**

**请求:**
```http
DELETE /api/issues/1/opinions/1
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "message": "意见删除成功"
}
```

## 7. 投票系统管理

### POST /api/issues/:issueId/vote-items

**创建投票事项**

**请求:**
```http
POST /api/issues/1/vote-items
Content-Type: application/json

{
  "title": "技术选型投票",
  "content": "选择前端框架",
  "type": "single"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "id": 1
}
```

### GET /api/issues/:issueId/vote-items

**获取投票事项列表**

**请求:**
```http
GET /api/issues/1/vote-items
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "vote_items": [
    {
      "id": 1,
      "title": "技术选型投票",
      "content": "选择前端框架",
      "type": "single",
      "status": "valid",
      "deadline_at": "2023-01-15T10:00:00Z",
      "options": [
        {
          "id": 1,
          "title": "React",
          "content": "Facebook开发的框架"
        }
      ]
    }
  ]
}
```

### POST /api/issues/:issueId/vote-items/:itemId/options

**创建投票选项**

**请求:**
```http
POST /api/issues/1/vote-items/1/options
Content-Type: application/json

{
  "title": "React",
  "content": "Facebook开发的框架"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "id": 1
}
```

### POST /api/issues/:issueId/vote-items/:itemId/vote

**提交投票**

**请求:**
```http
POST /api/issues/1/vote-items/1/vote
Content-Type: application/json

{
  "option_id": 1,
  "value": "agree",
  "reason": "技术成熟"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "message": "投票成功"
}
```

### GET /api/issues/:issueId/vote-items/:itemId/results

**获取投票结果**

**请求:**
```http
GET /api/issues/1/vote-items/1/results
Content-Type: application/json
```

**响应 (200):**
```json
{
  "results": [
    {
      "option_id": 1,
      "title": "React",
      "votes": 5
    }
  ],
  "total_votes": 8,
  "total_eligible": 10,
  "participation_rate": 0.8,
  "max_votes": 5
}
```

## 8. 休假记录管理

### GET /api/leaves

**获取休假记录列表**

**请求:**
```http
GET /api/leaves
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "leaves": [
    {
      "id": 1,
      "user_id": 1,
      "nickname": "张三",
      "leave_date": "2023-01-15",
      "status": "休假空闲",
      "created_at": "2023-01-10T10:00:00Z"
    }
  ]
}
```

### POST /api/leaves

**创建休假记录**

**请求:**
```http
POST /api/leaves
Content-Type: application/json

{
  "leave_date": "2023-01-15",
  "status": "休假空闲"
}
```

**响应 (200):**
```json
{
  "ok": true,
  "id": 1,
  "message": "休假申请成功"
}
```

### DELETE /api/leaves/:id

**删除休假记录**

**请求:**
```http
DELETE /api/leaves/1
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "message": "休假记录删除成功"
}
```

## 9. 图片文件管理

### POST /api/images

**上传图片**

**请求:**
```http
POST /api/images
Content-Type: multipart/form-data

file: <image_file>
service_object: "labor_1"
```

**响应 (200):**
```json
{
  "ok": true,
  "image_url": "/static/images/labor_1_1_2023-01-01_100000.jpg"
}
```

### DELETE /api/images

**删除图片**

**请求:**
```http
DELETE /api/images?image_name=labor_1_1_2023-01-01_100000.jpg
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true
}
```

### GET /api/get_labor_images

**查询劳动记录图片**

**请求:**
```http
GET /api/get_labor_images?labor_id=1
Content-Type: application/json
```

**响应 (200):**
```json
{
  "ok": true,
  "images": [
    "/static/images/labor_1_1_2023-01-01_100000.jpg"
  ]
}
```

## 通用错误响应

**未登录 (401):**
```json
{
  "ok": false,
  "error": "未登录"
}
```

**权限不足 (403):**
```json
{
  "ok": false,
  "error": "无权限"
}
```

**资源不存在 (404):**
```json
{
  "ok": false,
  "error": "资源不存在"
}
```

**参数错误 (400):**
```json
{
  "ok": false,
  "error": "参数错误"
}
```

**服务器错误 (500):**
```json
{
  "ok": false,
  "error": "服务器错误"
}