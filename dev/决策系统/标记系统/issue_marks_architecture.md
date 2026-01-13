# 议题标记功能整体架构设计

## 1. 数据表结构

### issue_marks 表设计
```sql
CREATE TABLE IF NOT EXISTS issue_marks (
    id SERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL,
    user_id INTEGER NOT NULL,
    name VARCHAR(64) NOT NULL,
    value SMALLINT NOT NULL CHECK (value IN (0,1)),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(issue_id, user_id, name), -- 每个用户对每个议题的每个标记只能设置一次
    FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 添加索引
CREATE INDEX IF NOT EXISTS idx_issue_marks_issue_id ON issue_marks(issue_id);
CREATE INDEX IF NOT EXISTS idx_issue_marks_user_id ON issue_marks(user_id);
CREATE INDEX IF NOT EXISTS idx_issue_marks_name ON issue_marks(name);
```

### 标记类型定义
- `talk_worthy`: 是否值得讨论 (0=不值得, 1=值得)
- `vote_worthy`: 是否可以投票 (0=不值得, 1=值得)

## 2. 后端API设计

### 2.1 注册路由
```go
func RegisterMarkRoutes(api *gin.RouterGroup, db *sql.DB, getUser func(*gin.Context) *models.User, fail func(*gin.Context, int, string), succ func(*gin.Context, gin.H)) {
    // 设置标记
    api.POST("/issues/:issueId/marks", setIssueMark(db, getUser, fail, succ))

    // 获取用户的标记
    api.GET("/issues/:issueId/marks", getUserMarks(db, getUser, fail, succ))

    // 获取议题的所有标记统计
    api.GET("/issues/:issueId/marks/stats", getIssueMarksStats(db, getUser, fail, succ))
}
```

### 2.2 API端点详细设计

#### POST /api/issues/:issueId/marks - 设置标记
**请求体:**
```json
{
    "name": "talk_worthy",
    "value": 1
}
```

**响应:**
```json
{
    "message": "标记设置成功"
}
```

**业务逻辑:**
1. 验证用户登录
2. 验证议题存在
3. 验证name是否有效 (talk_worthy, vote_worthy)
4. 验证value是否为0或1
5. 使用UPSERT操作更新标记

#### GET /api/issues/:issueId/marks - 获取用户标记
**响应:**
```json
{
    "marks": {
        "talk_worthy": 1,
        "vote_worthy": 0
    }
}
```

**业务逻辑:**
1. 验证用户登录
2. 查询用户对该议题的所有标记
3. 返回name-value映射

#### GET /api/issues/:issueId/marks/stats - 获取标记统计
**响应:**
```json
{
    "stats": {
        "talk_worthy": {
            "worthy": 15,
            "not_worthy": 3,
            "total": 18
        },
        "vote_worthy": {
            "worthy": 12,
            "not_worthy": 6,
            "total": 18
        }
    }
}
```

## 3. 前端UI组件设计

### 3.1 标记按钮组件
```javascript
class IssueMarkButtons {
    constructor(container, issueId) {
        this.container = container;
        this.issueId = issueId;
        this.marks = {};
        this.init();
    }

    async init() {
        await this.loadUserMarks();
        this.render();
        this.bindEvents();
    }

    render() {
        const html = `
            <div class="mark-buttons">
                <div class="mark-group">
                    <label>是否值得讨论：</label>
                    <button class="btn ${this.marks.talk_worthy === 1 ? 'active' : ''}"
                            data-mark="talk_worthy" data-value="1">
                        值得讨论
                    </button>
                    <button class="btn ${this.marks.talk_worthy === 0 ? 'active' : ''}"
                            data-mark="talk_worthy" data-value="0">
                        不值得讨论
                    </button>
                </div>
                <div class="mark-group">
                    <label>是否可以投票：</label>
                    <button class="btn ${this.marks.vote_worthy === 1 ? 'active' : ''}"
                            data-mark="vote_worthy" data-value="1">
                        可以投票
                    </button>
                    <button class="btn ${this.marks.vote_worthy === 0 ? 'active' : ''}"
                            data-mark="vote_worthy" data-value="0">
                        不可以投票
                    </button>
                </div>
            </div>
        `;
        this.container.innerHTML = html;
    }
}
```

### 3.2 标记统计组件
```javascript
class IssueMarkStats {
    constructor(container, issueId) {
        this.container = container;
        this.issueId = issueId;
        this.stats = {};
        this.init();
    }

    async init() {
        await this.loadStats();
        this.render();
    }

    render() {
        // 渲染饼图或柱状图显示统计信息
    }
}
```

## 4. 权限控制和数据验证

### 4.1 权限规则
- **设置标记:** 任何登录用户都可以为任何议题设置标记
- **查看标记:** 登录用户可以查看自己的标记和统计信息
- **数据隔离:** 用户只能修改自己的标记记录

### 4.2 数据验证规则
- `issue_id`: 必须存在于issues表
- `user_id`: 必须是当前登录用户ID
- `name`: 只能是预定义的标记类型 ('talk_worthy', 'vote_worthy')
- `value`: 只能是0或1

### 4.3 业务规则
- 每个用户对每个议题的每个标记只能设置一次
- 设置相同标记多次会更新value
- 删除议题时自动删除相关标记 (CASCADE)

## 5. 数据迁移计划

### 5.1 从旧系统迁移
旧系统使用issues表数组字段，需要迁移到issue_marks表：

```sql
-- 迁移 talk_worthy 数据 (public_discussion_worthy -> talk_worthy=1)
INSERT INTO issue_marks (issue_id, user_id, name, value, created_at)
SELECT i.id, unnest(i.public_discussion_worthy), 'talk_worthy', 1, CURRENT_TIMESTAMP
FROM issues i
WHERE i.public_discussion_worthy IS NOT NULL AND array_length(i.public_discussion_worthy, 1) > 0;

-- 迁移 no_public_discussion_value -> talk_worthy=0
INSERT INTO issue_marks (issue_id, user_id, name, value, created_at)
SELECT i.id, unnest(i.no_public_discussion_value), 'talk_worthy', 0, CURRENT_TIMESTAMP
FROM issues i
WHERE i.no_public_discussion_value IS NOT NULL AND array_length(i.no_public_discussion_value, 1) > 0;

-- 迁移 vote_worthy 数据 (approve_convention_vote -> vote_worthy=1)
INSERT INTO issue_marks (issue_id, user_id, name, value, created_at)
SELECT i.id, unnest(i.approve_convention_vote), 'vote_worthy', 1, CURRENT_TIMESTAMP
FROM issues i
WHERE i.approve_convention_vote IS NOT NULL AND array_length(i.approve_convention_vote, 1) > 0;

-- 迁移 oppose_convention_vote -> vote_worthy=0
INSERT INTO issue_marks (issue_id, user_id, name, value, created_at)
SELECT i.id, unnest(i.oppose_convention_vote), 'vote_worthy', 0, CURRENT_TIMESTAMP
FROM issues i
WHERE i.oppose_convention_vote IS NOT NULL AND array_length(i.oppose_convention_vote, 1) > 0;
```

### 5.2 清理旧字段
迁移完成后，移除issues表的旧数组字段。

## 6. 集成测试计划

### 6.1 单元测试
- 测试API端点的参数验证
- 测试数据库约束 (UNIQUE, FOREIGN KEY)
- 测试权限控制

### 6.2 集成测试
- 测试完整的标记设置流程
- 测试并发访问的UNIQUE约束
- 测试数据迁移脚本

### 6.3 前端测试
- 测试UI组件的交互逻辑
- 测试API调用的错误处理
- 测试实时统计更新

## 7. 系统架构图

```mermaid
graph TB
    subgraph "前端层"
        UI[议题详情页面<br/>IssueDetailPage]
        MBC[标记按钮组件<br/>IssueMarkButtons]
        MSC[标记统计组件<br/>IssueMarkStats]
    end

    subgraph "API层"
        API1[POST /api/issues/:issueId/marks<br/>设置标记]
        API2[GET /api/issues/:issueId/marks<br/>获取用户标记]
        API3[GET /api/issues/:issueId/marks/stats<br/>获取统计]
    end

    subgraph "业务逻辑层"
        BL1[MarkService<br/>标记业务逻辑]
        VAL[数据验证<br/>Validation]
        AUTH[权限控制<br/>Authorization]
    end

    subgraph "数据访问层"
        DAO[IssueMarksDAO<br/>数据访问对象]
    end

    subgraph "数据库层"
        DB[(issue_marks表<br/>PostgreSQL)]
    end

    UI --> MBC
    UI --> MSC
    MBC --> API1
    MBC --> API2
    MSC --> API3

    API1 --> BL1
    API2 --> BL1
    API3 --> BL1

    BL1 --> VAL
    BL1 --> AUTH
    BL1 --> DAO

    DAO --> DB
```

```mermaid
sequenceDiagram
    participant U as 用户
    participant F as 前端
    participant A as API
    participant B as 业务逻辑
    participant D as 数据库

    U->>F: 点击标记按钮
    F->>A: POST /api/issues/:issueId/marks
    A->>B: 验证权限和参数
    B->>D: UPSERT标记记录
    D-->>B: 确认操作
    B-->>A: 返回成功
    A-->>F: 返回响应
    F->>F: 更新UI状态
    F->>U: 显示更新结果
```

## 8. 实现顺序

1. **Phase 1: 后端基础**
   - 创建issue_marks表
   - 实现基本的API端点 (setIssueMark, getUserMarks)
   - 添加权限验证和数据验证

2. **Phase 2: 前端集成**
   - 创建标记按钮组件
   - 集成到议题详情页面
   - 测试UI交互

3. **Phase 3: 高级功能**
   - 实现统计API (getIssueMarksStats)
   - 添加统计显示组件
   - 优化性能和用户体验

4. **Phase 4: 数据迁移**
   - 执行数据迁移脚本
   - 验证迁移结果
   - 清理旧代码和字段

5. **Phase 5: 测试和部署**
   - 执行完整的测试套件
   - 部署到生产环境
   - 监控和优化