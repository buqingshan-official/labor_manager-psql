# HTTP URL 接口命名规范

## 概述

本规范定义了项目中HTTP URL接口的命名和设计标准，
旨在确保API的一致性、可读性和可维护性。
采用RESTful设计原则，结合项目实际需求进行调整。

## 基本原则

1. **RESTful风格**：使用HTTP方法表示操作，使用URL表示资源
2. **小写字母**：所有URL路径使用小写字母，不使用大写字母
3. **复数资源名**：资源名称使用复数形式，如`users`、`labors`
4. **清晰语义**：URL应直观反映其功能含义
5. **无动词**：避免在URL中使用动词，操作通过HTTP方法表示

## URL结构

```
/api/{资源名}[/{资源ID}][/{子资源名}[/{子资源ID}]]
```

### 示例
- `/api/users` - 用户列表
- `/api/users/123` - 特定用户
- `/api/labors/456/images` - 特定劳动记录的图片
- `/api/session` - 会话信息

## HTTP方法

| 方法 | 用途 | 示例 |
|------|------|------|
| GET | 查询资源 | GET /api/labors |
| POST | 创建资源 | POST /api/labors |
| PUT | 全量更新资源 | PUT /api/labors/123 |
| DELETE | 删除资源 | DELETE /api/labors/123 |
| PATCH | 部分更新资源 | PATCH /api/labors/123 |

## 资源命名规则

1. **英文单词**：使用英文单词，避免中文
2. **小写字母**：全小写
3. **下划线分隔**：多个单词使用下划线连接，如`labor_records`
4. **复数形式**：资源集合使用复数
5. **一致性**：同一资源在所有地方使用相同名称

### 常用资源名
- `users`       - 用户
- `labors`      - 劳动记录
- `evaluations` - 评价记录
- `images`      - 图片
- `session`     - 会话
- `issues`      - 议题
- `opinions`    - 意见
- `vote-items`  - 投票事项
- `leaves`      - 休假记录

## 查询参数

1. **过滤参数**：使用直观的参数名，如`start`、`end`、`wechat`、`limit`
2. **小写字母**：参数名全小写
3. **下划线分隔**：多个单词用下划线，如`start_date`
4. **时间格式**：使用ISO 8601格式，如`2023-01-01T00:00:00Z`

### 示例
```
GET /api/labors?start=2023-01-01&end=2023-12-31&wechat=user123&limit=50
```

## 特殊接口命名

1. **认证相关**：使用简单动词，如`login`、`logout`、`register`
2. **会话管理**：直接使用`session`

## 版本控制

当前版本无需版本控制。如需版本控制，可使用以下方式：
```
/api/v1/users
```

## 错误响应

遵循HTTP状态码标准：
- 200: 成功
- 400: 请求参数错误
- 401: 未认证
- 403: 权限不足
- 404: 资源不存在
- 500: 服务器错误

## 现有接口说明

基于当前项目API：

### 用户认证管理
- `GET  /api/session`  - 获取当前会话
- `POST /api/login`    - 用户登录
- `POST /api/register` - 用户注册

### 成员记录管理
- `GET    /api/users`    - 获取用户列表
- `PUT    /api/users/:id` - 更新用户信息
- `DELETE /api/users/:id` - 删除用户

### 劳动记录管理
#### 基本数据
- `GET    /api/labors`            - 获取劳动记录列表（支持过滤）
- `GET    /api/labors/modified`   - 获取被修改的劳动记录
- `POST   /api/labors`            - 创建劳动记录
- `PUT    /api/labors/:id`        - 更新劳动记录
- `DELETE /api/labors/:id`        - 删除劳动记录
#### 推算数据
- `GET  /api/summary/daily`       - 日工时汇总
- `GET  /api/summary/weekly`      - 周工时汇总

### 评价记录管理
- `GET    /api/evaluations`       - 获取评价记录列表（支持过滤）
- `POST   /api/evaluations`       - 创建评价记录
- `POST   /api/delete_evaluation` - 删除评价记录（兼容旧接口）
- `DELETE /api/evaluations/:id`   - 删除评价记录

### 议题管理
#### 基本数据
- `POST   /api/issues`                     - 创建议题
- `GET    /api/issues`                     - 获取议题列表（支持过滤）
- `GET    /api/issues/:issueId`            - 获取议题详情
- `PUT    /api/issues/:issueId`            - 更新议题
- `DELETE /api/issues/:issueId`            - 删除议题
#### 用户操作
- `POST   /api/issues/:issueId/read`       - 标记议题为已读
- `POST   /api/issues/:issueId/favorite`   - 收藏/取消收藏议题
#### 标记管理
- `POST   /api/issues/:issueId/marks`      - 设置议题标记
- `GET    /api/issues/:issueId/marks`      - 获取用户的标记
- `GET    /api/issues/:issueId/marks/stats` - 获取议题标记统计
#### 管理功能
- `GET    /api/issues/:issueId/read-users`   - 获取已读人员列表
- `POST   /api/issues/:issueId/manual-read`  - 手动添加已读人员
- `POST   /api/issues/:issueId/manual-opinion` - 手动添加意见确定人员

### 意见管理
- `POST   /api/issues/:issueId/opinions`              - 提交意见
- `PUT    /api/issues/:issueId/opinions/:opinionId`  - 更新意见
- `DELETE /api/issues/:issueId/opinions/:opinionId`  - 删除意见

### 投票系统管理
#### 投票事项
- `POST   /api/issues/:issueId/vote-items`                  - 创建投票事项
- `GET    /api/issues/:issueId/vote-items`                  - 获取投票事项列表
- `PUT    /api/issues/:issueId/vote-items/:itemId`          - 更新投票事项
- `DELETE /api/issues/:issueId/vote-items/:itemId`          - 删除投票事项
#### 投票选项
- `POST   /api/issues/:issueId/vote-items/:itemId/options`             - 创建投票选项
- `PUT    /api/issues/:issueId/vote-items/:itemId/options/:optionId`   - 更新投票选项
- `DELETE /api/issues/:issueId/vote-items/:itemId/options/:optionId`   - 删除投票选项
#### 投票配置
- `POST   /api/issues/:issueId/vote-items/:itemId/config`    - 配置投票
- `GET    /api/issues/:issueId/vote-items/:itemId/config`    - 获取投票配置
#### 投票操作
- `POST   /api/issues/:issueId/vote-items/:itemId/vote`       - 提交投票
- `GET    /api/issues/:issueId/vote-items/:itemId/results`    - 获取投票结果
- `GET    /api/issues/:issueId/vote-items/:itemId/user-vote`  - 获取用户投票
- `POST   /api/issues/:issueId/vote-items/:itemId/close`      - 手动截至投票
- `POST   /api/issues/:issueId/vote-items/:itemId/judge`      - 完成投票结果判断

### 休假记录管理
- `GET    /api/leaves`      - 获取休假记录列表
- `POST   /api/leaves`      - 创建休假记录
- `DELETE /api/leaves/:id`  - 删除休假记录

### 图片文件管理
#### 基本数据
- `POST /api/upload_image`       - 上传图片（兼容旧接口）
- `POST /api/images`             - 上传图片
- `DELETE /api/delete_image`     - 删除图片（兼容旧接口）
- `DELETE /api/images`           - 删除图片
#### 查询数据
- `GET  /api/get_labor_images`      - 查询某条劳动的全部图片
- `GET  /api/get_evaluation_images` - 查询某条评价的全部图片

## 注意事项

1. **向后兼容**：新接口应保持与现有接口的一致性
2. **文档同步**：接口变更时及时更新相关文档
3. **测试覆盖**：重要接口应有完整的单元测试
4. **安全性**：敏感操作需要适当的认证和授权
5. **性能考虑**：接口设计应考虑数据库查询效率和响应时间