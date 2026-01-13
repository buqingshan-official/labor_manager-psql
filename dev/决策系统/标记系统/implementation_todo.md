# 议题标记功能实现任务列表

## 📋 任务概览
基于issue_marks数据表的议题标记功能（talk_worthy和vote_worthy）整体架构设计已完成。以下是详细的实现计划：

## 🔍 已完成分析
- ✅ 分析issue_marks表结构和约束
- ✅ 设计后端API端点（设置/获取标记/统计）
- ✅ 规划前端UI组件和交互逻辑
- ✅ 定义权限控制和数据验证规则
- ✅ 制定集成测试计划
- ✅ 创建详细的技术规格文档

## 📁 关键文件和位置
- **架构文档**: `dev/议题系统/issue_marks_architecture.md`
- **数据库表**: `sql/issues/marks_create_table.sql`
- **后端代码**: `internal/issues/` (待添加标记相关函数)
- **前端代码**: `static/js/` (待添加标记组件)

## 🛠️ 实现步骤

### Phase 1: 后端基础实现
- [ ] 在 `internal/issues/opinions.go` 中添加标记路由注册
- [ ] 实现 `setIssueMark` 函数 (POST /api/issues/:issueId/marks)
- [ ] 实现 `getUserMarks` 函数 (GET /api/issues/:issueId/marks)
- [ ] 实现 `getIssueMarksStats` 函数 (GET /api/issues/:issueId/marks/stats)
- [ ] 添加数据验证和权限控制逻辑

### Phase 2: 前端组件开发
- [ ] 创建 `IssueMarkButtons` 组件类
- [ ] 创建 `IssueMarkStats` 组件类
- [ ] 在议题详情页面 (`issue-detail.html`) 集成标记组件
- [ ] 添加CSS样式支持标记按钮交互

### Phase 3: 数据迁移
- [ ] 创建数据迁移脚本 (从旧数组字段迁移到issue_marks表)
- [ ] 执行迁移测试和验证
- [ ] 更新相关查询以使用新表结构

### Phase 4: 测试和优化
- [ ] 编写单元测试 (API端点、数据验证)
- [ ] 编写集成测试 (完整用户流程)
- [ ] 性能测试和优化 (索引、查询优化)
- [ ] 前端交互测试和用户体验优化

### Phase 5: 部署和监控
- [ ] 在测试环境部署和验证
- [ ] 执行端到端测试
- [ ] 生产环境部署
- [ ] 监控系统稳定性和性能

## 🎯 关键技术要点
- **数据库**: 使用UPSERT操作确保幂等性
- **权限**: 任何登录用户可设置标记，数据隔离
- **验证**: 严格的参数验证和业务规则检查
- **前端**: 响应式UI，支持实时状态更新

## 🔗 依赖关系
- 依赖现有的用户认证系统
- 依赖议题系统的issue_id和user_id
- 需要Gin框架和PostgreSQL支持

## 📊 预计工作量
- 后端开发: 2-3天
- 前端开发: 1-2天
- 测试和迁移: 1-2天
- 总计: 4-7天 (取决于测试复杂度)

## ⚠️ 风险和注意事项
- 数据迁移需要谨慎处理，避免数据丢失
- 需要考虑并发访问的UNIQUE约束冲突
- 前端状态同步需要处理网络延迟情况
- 统计功能需要考虑性能优化

---
*此任务列表基于详细的架构分析，请在开始实现前确认计划是否满意。*