# 移动端原生App开发说明

## 引言

本说明文档旨在为移动端原生App开发人员提供与劳动管理系统后端对接的详细指南。
该系统主要用于管理劳动记录、评价、图片上传、加班计算等功能。

移动端App需要对接的主要功能包括用户认证、劳动记录管理、图片上传、评价系统、加班管理等。




## 项目概述

- **系统名称**: 劳动管理系统 (Labor Manager)
- **前端**: 静态HTML/JS + 原生移动端App
- **后端**: PHP (主要API) + Go (辅助服务)
- **数据库**: MySQL (主要) + PostgreSQL (加班模块)
- **认证方式**: Session-based + 微信号登录
- **时区**: 北京时间 (Asia/Shanghai)

## 技术栈

### 后端
- PHP 7.4+ (主要API: php/api.php)
- Go 1.19+ (辅助服务)
- MySQL 8.0+
- PostgreSQL 13+ (加班模块)

### 前端接口
- RESTful API
- JSON 数据格式
- Session Cookie 认证
- CORS 支持

### 移动端对接
- HTTP/HTTPS 请求
- JSON 数据解析
- 文件上传 (图片)
- Session 管理

## API 基础信息

### 基础URL
```
生产环境: https://your-domain.com/api/
开发环境: http://localhost/api/
```

### 请求格式
- Content-Type: application/json
- 认证: Cookie (session)
- 方法: GET, POST

### 响应格式
```json
{
  "ok": true/false,
  "error": "错误信息" // 当ok=false时
}
```

成功响应包含额外数据字段，如 "session", "labors" 等。

## 认证API

### 获取会话信息
- URL: `/api/session`
- 方法: GET
- 描述: 检查当前登录状态

响应示例:
```json
{
  "ok": true,
  "session": {
    "id": 1,
    "wechat": "user123",
    "nickname": "张三"
  }
}
```

### 用户登录
- URL: `/api/login`
- 方法: POST
- 请求体:
```json
{
  "wechat": "微信号",
  "password": "密码"
}
```

### 用户登出
- URL: `/api/logout`
- 方法: POST
- 描述: 清除会话

### 用户注册
- URL: `/api/register`
- 方法: POST
- 请求体:
```json
{
  "wechat": "微信号",
  "nickname": "昵称",
  "password": "密码"
}
```

## 劳动管理API

### 获取劳动记录列表
- URL: `/api/labors`
- 方法: GET
- 参数:
  - `start_dt`: 开始时间 (YYYY-MM-DD HH:MM:SS)
  - `end_dt`: 结束时间 (YYYY-MM-DD HH:MM:SS)

响应包含 "labors" 数组，每个劳动记录包括:
- id, name, worker_wechat, start_at, end_at, weight, points, nickname

### 获取单条劳动记录
- URL: `/api/labors?id={labor_id}`
- 方法: GET

### 创建劳动记录
- URL: `/api/create_labor`
- 方法: POST
- 请求体:
```json
{
  "name": "劳动名称",
  "worker_wechat": "微信号",
  "start_at": "2023-01-01 08:00:00",
  "end_at": "2023-01-01 18:00:00",
  "weight": 1.0,
  "points": 10.0
}
```

### 更新劳动记录
- URL: `/api/update_labor`
- 方法: POST
- 请求体:
```json
{
  "id": 123,
  "name": "新名称",
  "start_at": "...",
  // 其他可更新字段
}
```

### 删除劳动记录
- URL: `/api/delete_labor`
- 方法: POST
- 请求体:
```json
{
  "id": 123
}
```

## 图片管理API

### 获取劳动记录图片
- URL: `/api/labors/{labor_id}/images`
- 方法: GET
- 响应: 图片URL数组

### 上传图片
- URL: `/api/labors/{labor_id}/images`
- 方法: POST
- Content-Type: multipart/form-data
- 字段: image (文件)

## 评价系统API

### 获取评价列表
- URL: `/api/evaluations`
- 方法: GET
- 描述: 获取所有评价记录

响应包含评价数组，每个评价包括:
- id, labor_id, evaluator_id, eval_coeff, reason, evidence, images, created_at, updated_at

### 保存评价
- URL: `/api/save_evaluation`
- 方法: POST
- 请求体:
```json
{
  "labor_id": 123,
  "eval_coeff": 1.5,
  "reason": "评价理由",
  "evidence": "事实依据"
}
```

### 获取评价图片
- URL: `/api/get_evaluation_images?evaluation_id={evaluation_id}`
- 方法: GET
- 响应: 图片路径数组

### 上传评价图片
- URL: `/api/evaluations/{evaluation_id}/images`
- 方法: POST
- Content-Type: multipart/form-data
- 字段: image (文件)

## 用户管理API

### 获取用户列表
- URL: `/api/users`
- 方法: GET
- 响应: 用户数组 (id, nickname, wechat_id)

## 数据导出API

### 导出CSV
- URL: `/api/export/csv`
- 方法: GET
- 参数:
  - start: 开始时间
  - end: 结束时间

## 数据模型

### 用户 (users)
- id: 主键
- nickname: 昵称
- wechat_id: 微信号 (唯一)
- password: 密码哈希
- created_at: 创建时间
- updated_at: 更新时间

### 劳动记录 (labors)
- id: 主键
- name: 劳动名称
- worker_wechat: 工作者微信号
- start_at: 开始时间
- end_at: 结束时间
- weight: 权重 (默认1.0)
- points: 工分
- content: 劳动内容 (可选)
- images: 图片文件名列表 (JSON格式，可选)
- is_overtime: 是否为加班记录 (默认false)
- overtime_type: 加班类型 (0=普通, 1=日加班, 2=周加班, 3=节假日)
- created_at: 创建时间
- updated_at: 更新时间

### 评价 (evaluations)
- id: 主键
- labor_id: 关联劳动记录ID
- evaluator_id: 评价者用户ID
- eval_coeff: 评价系数 (0.1-2.0)
- reason: 评价理由
- evidence: 事实依据
- images: 图片文件名列表 (JSON格式，可选)
- created_at: 创建时间
- updated_at: 更新时间

### 评价图片 (evaluation_images)
- id: 主键
- evaluation_id: 关联评价ID
- image_path: 图片文件路径

### 节假日 (holidays)
- day: 日期 (主键)
- name: 节日名称
- multiplier: 工分倍数 (默认3)

### 图片存储
- 劳动记录图片: uploads/labor_{labor_id}/
- 评价图片: uploads/evaluation_{evaluation_id}/

## 时间处理

- 所有时间存储为北京时间 (Asia/Shanghai UTC+8)
- 前端传入时间如有时区信息，会自动转换为北京时间
- 无时区信息的时间假定为北京时间

## 开发环境设置

1. 克隆项目到本地
2. 配置MySQL/PostgreSQL数据库
3. 运行PHP服务器 (Apache/Nginx)
4. 启动Go服务 (如有需要)
5. 配置域名或使用localhost

### 配置文件
- `php/config.json`: 数据库密码、允许用户等
- `static/config.json`: 前端配置

## 移动端集成注意事项

1. **Session管理**: 使用Cookie存储session，请求时包含credentials
2. **CORS**: 确保后端支持移动端域名
3. **HTTPS**: 生产环境必须使用HTTPS
4. **错误处理**: 检查ok字段，处理error消息
5. **时间格式**: 使用 YYYY-MM-DD HH:MM:SS 格式
6. **文件上传**: 支持multipart/form-data

## 安全考虑

- 密码使用bcrypt哈希
- Session超时30天
- 权限检查: 只有管理员或记录所有者可修改/删除
- 输入验证: 服务端验证所有输入

## 常见问题

### Q: 如何处理时区?
A: 所有时间都应发送为北京时间字符串，服务端会处理转换。

### Q: Session过期怎么办?
A: 检查session API响应，如为null则重新登录。

### Q: 图片上传大小限制?
A: 取决于服务器配置，通常几MB以内。

### Q: 支持哪些图片格式?
A: JPEG, PNG等常见格式。

### Q: 如何处理评价系数?
A: 评价系数范围0.1-2.0，最终工分 = 原工时 × 权重 × 评价系数。

### Q: 加班记录如何识别?
A: 通过is_overtime字段和overtime_type区分不同类型的加班。

## 加班系统说明

系统支持自动识别和计算加班工分：

1. **加班类型**:
   - 普通加班: overtime_type = 0
   - 日加班: overtime_type = 1 (工作日晚上或周末)
   - 周加班: overtime_type = 2 (周六日)
   - 节假日加班: overtime_type = 3 (法定节假日)

2. **节假日倍数**: holidays表定义了法定节假日的工分倍数（通常为3倍）

3. **自动计算**: 通过数据库触发器和函数自动计算加班工分

移动端App可以：
- 查看劳动记录是否为加班
- 显示加班类型和倍数
- 根据评价系数调整最终加班工分

## 联系方式

如有技术问题，请联系后端开发团队。

---

*文档版本: 1.1*
*最后更新: 2024-01-03*